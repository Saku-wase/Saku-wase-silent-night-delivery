// The far town: Whitechapel and London to the horizon, seen from the roofs, the title roof shot and the opening descent (never at street level).
// Built once at load, procedurally, from a few seeded random streams (no asset files). 9 draw calls, ~110k triangles, no lights, no shadows:
//   ground   one big quad; a 2048 px canvas mask (roads / lamp pools / Thames) is read by the shader, snow lumps are procedural
//   dome     a gradient sky with a warm city glow at the horizon (replaces the 80 m sky cylinder while the town shows)
//   near     InstancedMesh, single terraced houses (one geometry, ~34 tris: walls, pitched roof, 2 stacks) out to NEAR_R
//   mid/far  InstancedMesh, terrace runs 25-80 m long (stretched; 3 stacks / none) from NEAR_R to the edge; windows are procedural in the fragment shader
//   lamps    one THREE.Points, a warm glow per gas lamp along the streets (+ ship lanterns / scaffold braziers)
//   marks    merged landmarks: St Paul's (west), Tower Bridge under construction (south-west), ships, gasholders, factory chimneys, church spires
//   smoke    camera-facing puffs above the factory chimneys
// Shading is a small unlit-style shader fed with the real moon / hemisphere light colours (so it matches the built map in every state) and its own height fog:
// the street smog is a layer (about 7 m scale height), so roofs, chimneys and the dome poke out of it, and the far ring fades to the horizon colour.
import * as THREE from 'three';

const R_TOWN = 1000, NEAR_R = 200, MID_R = 440;
const TRAIN_PH = .618, TRAIN_PH2 = .976;   // train phases (fractions of the 70 s loop): at the opening's frozen time (41 s) the up train is on the west leg, the down train on the east leg of the S view, near the kink 120 m south
const C0 = { x: -17, z: -28 };                  // centre of the town (the built map's middle)
const MAP_SPAN = 2400, MAP_PX = 2048;           // canvas mask: covers C0 +- 1200 m
const GY = -0.3;                                // ground height (the cinematic ground disc sat here too)
const TAU = Math.PI * 2;
const RF = 0.28;                                // roof rise / wall height
const SP_AZ = Math.atan2(-1465 - 1.9, 317 - 5.5);   // St Paul's azimuth from the ridge (atan(x, z), as the dome shader measures it)

const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 1888 Thames: a meandering band south of the town (z grows to the south, x to the east)
const riverZ = (x) => 585 + 55 * Math.sin(x / 310 + 0.6) + 28 * Math.sin(x / 127 + 2);
const riverHW = (x) => 95 + 18 * Math.sin(x / 190 + 1);

// ---------------------------------------------------------------- shared GLSL
const COMMON = /* glsl */`
uniform vec3 uFog0, uWarm, uMoonDir, uMoonE, uHemiS, uHemiG;
uniform float uRho, uH, uRhoTop, uFar0, uFar1, uFogK, uTime, uComp, uInv, uDith;
const float PI = 3.14159265;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float fz(float f, vec2 p){ return 1. - smoothstep(.3, .7, max(fwidth(p.x), fwidth(p.y)) * f); }   // fade for a noise term whose cells approach a pixel
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
vec3 skyFogCol(vec3 dir){ float h = length(dir.xz); float w = clamp(-dir.x / max(h, 1e-3) * .5 + .5, 0., 1.); return uFog0 + uWarm * (.22 + .78 * w * w); }
vec3 smogC(vec3 d){ float h = length(d.xz); float w = clamp(-d.x / max(h, 1e-3) * .5 + .5, 0., 1.); return vec3(.030, .022, .014) + uWarm * vec3(.55, .42, .26) * (.5 + .5 * w); }   // one smog colour for sky band, haze and smoke: brown-yellow, lit from below by the town
float hazeT(vec3 wp){ float m = (wp.y + cameraPosition.y) * .5 - 18.; return uInv * length(wp - cameraPosition) * exp(-m * m / 60.); }   // the cold-night inversion: one low brown-grey smog layer centred about 18 m
float fogF(vec3 wp, float k){
  vec3 v = wp - cameraPosition; float d = length(v), dy = wp.y - cameraPosition.y, kk = 1. / uH;
  float f = abs(kk * dy) < 1e-3 ? exp(-kk * cameraPosition.y) : (exp(-kk * cameraPosition.y) - exp(-kk * wp.y)) / (kk * dy);
  float tau = (uRho * d * f + uRhoTop * d + hazeT(wp)) * k;   // k < 1: tall landmarks keep more of their contrast than the street-level houses
  return max(1. - exp(-tau), smoothstep(uFar0, uFar1, d) * min(1., k * 2.));
}
// exposure compensation + 2 LSB triangular dither (the 8 bit linear scene target would band in a dark gradient without it; R5 G1: uDith = 0 while the post pass renders the town into its half-float target)
vec3 outC(vec3 c){ vec2 p = gl_FragCoord.xy; float n = h21(p + fract(uTime) * 17.) + h21(p * 1.37 + 5.1) - 1.; return c * uComp + n * (.45 / 255.) * uDith; }
vec3 fogC(vec3 wp){ vec3 d = normalize(wp - cameraPosition); return mix(skyFogCol(d), smogC(d), min(.6, hazeT(wp) * 1.6)); }
vec3 irr(vec3 N){ return uMoonE * max(dot(N, uMoonDir), 0.) + mix(uHemiG, uHemiS, .5 + .5 * N.y); }
`;

const HOUSE_VS = /* glsl */`
attribute float kind; attribute vec4 aInst; attribute vec3 aCol; attribute vec4 aShape; attribute vec3 mph;
varying vec3 vN, vW, vCol; varying vec4 vInst; varying vec3 vWall; varying float vKind; varying vec3 vM; varying vec3 vSh; varying float vFr; varying vec4 vRf;
const float RF = ${RF};
void main(){
  mat4 im = instanceMatrix;
  vec3 s = vec3(length(im[0].xyz), length(im[1].xyz), length(im[2].xyz));
  vec3 p = position;
  float ty = aShape.x, hip = aShape.y, par = aShape.z;
  // roof profile above the wall top (in wall heights): eave / break / centre, break row z and the stack top rise
  float e = 0., b = RF * .42, c = RF, zb = .30, pk = RF;
  if (ty > 4.5) { e = 0.; b = 0.; c = 0.; zb = .30; pk = 0.; }                      // R4: a mono-pitch lean-to (outriggers, privies, sheds), set per vertex below
  else if (ty > 3.5) { e = par; b = 0.; c = 0.; zb = .46; pk = par; }                    // flat roof behind a parapet
  else if (ty > 2.5) { b = RF * 1.7; c = RF * 2.; zb = .40; pk = c; }               // mansard
  else if (ty > 1.5) { e = par; b = RF * .95; c = RF * .3; zb = .30; pk = b; }      // M / butterfly roof behind a parapet
  { float rm = (aShape.w > .01 && ty < 2.5) ? aShape.w : 1.; b *= rm; c *= rm; pk *= rm; }   // a per-house pitch: broken ridges along every row
  if (kind < 4.5 && mph.y > -.5) {                                                   // a roof or gable-end vertex: (column, row)
    float row = mph.y, col = mph.x;
    float zr = row < .5 ? -.52 : row < 1.5 ? -zb : row < 2.5 ? 0. : row < 3.5 ? zb : .52;
    float h = (row < .5 || row > 3.5) ? e : (row < 1.5 || row > 2.5 && row < 3.5) ? b : c;
    float xs = col < .5 ? -.5 : col < 1.5 ? -.5 + hip : col < 2.5 ? .5 - hip : .5;
    if (hip > .001 && (col < .5 || col > 2.5)) h = e;                                // hipped: the ends come down to the eaves
    if (ty > 4.5) h = RF * 1.8 * (.52 - zr) / 1.04;                                  // high at -z (the house side), 0 at +z
    p = vec3(xs, 1. + h, zr);
  } else if (mph.z > .5 && mph.z < 1.5) p.y += par;                                 // wall tops rise into the parapet
  else if (mph.z > 1.5 && mph.z < 2.5) p.y = 1. + c * .3;                           // stack base: buried in the roof
  else if (mph.z > 2.5) { p.y += pk - RF; if (kind > 4.5) p.y += mph.x * .95 / s.y; }   // stack top (and the pot cards standing on it)
  vec4 wp = modelMatrix * im * vec4(p, 1.);
  vW = wp.xyz; vN = normalize(mat3(modelMatrix * im) * (normal / (s * s)));
  float uCard = abs(normal.z) > .5 ? p.x * s.x : p.z * s.z;
  vWall = vec3(kind < .5 ? p.x * s.x : (kind > 1.5 && kind < 2.5) ? p.x * s.x : kind > 4.5 ? uCard : p.z * s.z, p.y * s.y, s.y);
  float fz = aInst.w > .5 ? 1. : aInst.w < -.5 ? -1. : 0.;
  vFr = (kind < .5 && normal.z * fz > .5) ? 1. : 0.;
  vKind = kind; vCol = aCol; vInst = aInst; vM = mph; vSh = aShape.xyz; vRf = vec4(p.x, p.z, s.x, s.z);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const HOUSE_FS = /* glsl */`
varying vec3 vN, vW, vCol; varying vec4 vInst; varying vec3 vWall; varying float vKind; varying vec3 vM; varying vec3 vSh; varying float vFr; varying vec4 vRf;
uniform float uBounce;
${COMMON}
float cvr(float a, float b, float x, float w){ w = max(w, 1e-4); return clamp((min(x + w * .5, b) - max(x - w * .5, a)) / w, 0., 1.); }
void main(){
  vec3 N = normalize(vN); float hs = floor(vInst.x * 4096. + .5) / 4096., kind = vKind;   // R7 S1: the instance id is quantised: the varying's per-pixel ULP noise fed the high-gain hashes below (the 2 px brick stipple)
  vec3 alb, em = vec3(0.); float gk = 0.;
  if (kind > 4.5) {                                   // chimney pots: 2-4 solid pot shapes cut out of a crossed pair of cards (a solid pot row when a slot is under 3 px)
    float seed = vM.z * 10. + hs * 97., u = vM.y, v = vM.x;
    float n = 2. + floor(h21(vec2(seed, 1.)) * 2.99), fi = u * n, i = floor(fi), lu = fract(fi) - .5;
    float kp = h21(vec2(seed + 3., i)), rh = .55 + .4 * h21(vec2(seed, i + 9.));
    float hw = .2 * (1. + .35 * smoothstep(rh - .2, rh, v));                          // a flared rim
    if (kp > .8) { hw = .15 * (1. + .3 * smoothstep(rh - .2, rh, v)); rh = min(1., rh * 1.15 + .1); }   // a slim tall-boy
    if (fwidth(fi) > .2) { hw = .5; rh *= .8; }                                      // too small to read: one solid row
    if (v > rh || abs(lu) > hw) discard;
    alb = vCol * .5 + vec3(.06, .03, .02);
    alb *= 1. - .5 * smoothstep(hw - .06, hw, abs(lu)) * step(fwidth(fi), .1);                              // a dark edge: the outline
    if (kp > .94 && v > rh - .1) alb = vec3(.34, .39, .5);                           // snow cap (12%)
    else if (kp > .7 && kp <= .8 && abs(lu) < .07 && v > rh * .5 && v < rh * .8) alb = vec3(.02);   // a cowl's dark mouth
    vec3 colp = alb * irr(vec3(0., .4, .9)); float fgp = fogF(vW, uFogK);
    gl_FragColor = vec4(outC(mix(colp, fogC(vW), fgp)), 1.); return;
  }
  vec3 Nf = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(Nf, cameraPosition - vW) < 0.) Nf = -Nf;
  if (kind > 1.5 && kind < 2.5) N = Nf;
  float snowK = 0.;                                     // ledge snow: lit like snow (up-facing), broken up
  if (kind < 1.5) {                                   // brick wall (front / back, or the gable of the terrace)
    alb = vCol * (.995 + mix(.12, .55, 1. - smoothstep(.06, .2, fwidth(vWall.x))) * (vn(vWall.xy * vec2(1.6, 1.2) + hs * 40.) - .5)) * (.75 + .5 * h21(vec2(hs * 13., 8.)));   // R6 G2: the 5 m blotch fades to .12 where a pixel is 6-20 cm (it read as a checker at 100 m)
    alb *= 1. + .12 * (vn(vWall.xy * vec2(3.5, 13.)) - .5) * (1. - smoothstep(.3, .8, fwidth(vWall.y) * 13.)) * (1. - smoothstep(20., 60., length(vW - cameraPosition)));   // brick coursing
    alb *= 1. - .35 * smoothstep(5., 12., vWall.y) * vn(vWall.xy * .7);   // soot creeping up under the eaves
    alb *= 1. - .45 * h21(vec2(hs * 91., 3.)) * smoothstep(0., 12., vWall.y);   // per-house soot, heavier higher up
    vec2 g = vec2(vWall.x / (kind < .5 ? 2.7 : 3.4) + hs * 17., vWall.y / 3.05);
    vec2 fw = fwidth(g) + 1e-4, cell = floor(g), f = g - cell;
    float pl = step(3.5, vInst.w);                                                      // R4: aInst.w = 4 is a plain wall (yard walls, privies): no windows
    float bm = 0., bu = 0.;                                                              // R6 B2: a 2.4 m bay on 30 % of the front walls up to two storeys: chamfered flanks, wider windows
    { float P = vRf.z > 8. ? 5.8 : vRf.z, wx = vWall.x + vRf.z * .5, bi = floor(wx / P); bu = wx - bi * P - P * .5;
      bm = step(h21(vec2(bi + hs * 91., 7.)), .3) * vFr * (1. - step(6.1, vWall.y)) * step(abs(vInst.w), .5) * (1. - smoothstep(1.2, 1.2 + fwidth(wx) * 1.5, abs(bu))); }
    float brk = max(step(h21(cell * 2.3 + floor(hs * 97.) * vec2(3.7, 9.1)), .12), pl);          // 12% of the windows are bricked up
    float cov = cvr(.31 - .04 * bm, .71 + .04 * bm, f.x, fw.x) * cvr(.30, .78, f.y, fw.y) * (1. - brk);
    float hc = h21(cell + floor(hs * 97.) * vec2(13.1, 7.3));
    float lit = step(hc, vInst.y * (kind < .5 ? 1. : .3));
    float avg = smoothstep(.35, 1.2, max(fw.x, fw.y));
    float st = h21(cell * 3.1 + hs * 41.);                                              // what is behind the glass: curtain, blind, gap, candle, coloured glass or open gas light
    vec3 pc = mix(vec3(1.05, .6, .24), vec3(1., .78, .45), h21(cell * 1.7 + 3.)); float pe = 1.;
    if (st < .30) { pc = vec3(.9, .45, .2); pe = .35; }
    else if (st < .50) { pe = f.y > .55 ? .25 : 1.; }
    else if (st < .65) { pe = abs(f.x - .51) < .06 ? 1.4 : .2; }
    else if (st < .70) { pc = vec3(1., .35, .15); pe = .6; }
    else if (st < .73) { pc = vec3(.45, .6, 1.); pe = .5; }
    float e = mix(lit * cov * pe, vInst.y * .19, avg);
    float fl = .86 + .36 * ((vn(vec2(uTime * 1.3, hc * 40.)) * .6 + vn(vec2(uTime * 3.1, hc * 17.)) * .4) * 2. - 1.);   // R6 M2: two-octave noise, .5-2 Hz, a gas flame
    { float ts = uTime * .45 + hc * 13., tf = floor(ts), tq = fract(ts);   // R8: a hashed event per 2.2 s slot (a lamp carried past, a curtain drawn, the flame guttering): no period
      e *= 1. - .55 * step(h21(vec2(tf * 1.7 + hc * 9., cell.x * 3.1 + cell.y * 7.7 + hs * 11.)), .16) * smoothstep(0., .22, tq) * (1. - smoothstep(.5, .8, tq)); }   // R6 M2: a lamp carried past / a curtain drawn, 1.5 s every 12-20 s in 10 % of the lit cells
    em = pc * e * fl * 1.5;
    if (kind < .5 && vWall.y < 3.3 && h21(vec2(hs * 77., 5.)) < .2) alb = vec3(.15, .135, .105) * (.8 + .4 * vn(vWall.xy * vec2(1.2, 2.)));   // 20% have a stucco ground floor
    float soot = (1. - avg) * (1. - cov) * step(.26, f.x) * step(f.x, .76) * (1. - smoothstep(0., .3, f.y)) * (.35 + .65 * vn(vec2(cell.x * 7. + hs * 30., f.y * 5.)));
    alb *= 1. - .45 * soot * (1. - brk);                                              // soot streaks under the window heads
    float cov2 = cvr(.36, .66, f.x, fw.x) * cvr(.35, .73, f.y, fw.y) * (1. - pl);
    float dkp = step(.75, h21(cell * 2.7 + hs * 13.)), rf = .6 + .6 * h21(cell + .7);    // 25% of the panes sit behind dark curtains, the rest reflect the sky unevenly
    alb = mix(alb, mix(vec3(.008, .010, .016) * rf, vec3(.006), dkp), cov * (1. - avg * .6) * .9);
    em += vec3(.004, .006, .012) * rf * (1. - dkp) * cov * (1. - avg) * (1. - e);
    gk = cov * (1. - avg) * (1. - e);
    float pk = h21(vec2(hs * 61., 2.));                                                  // window paint, per house: soot-black, green, brown, bare, dull cream
    vec3 paint = pk < .35 ? vec3(.012) : pk < .55 ? vec3(.018, .03, .02) : pk < .75 ? vec3(.035, .022, .014) : pk < .9 ? alb * 1.15 : vec3(.075, .068, .055);
    alb = mix(alb, paint, max(cov - cov2, 0.) * (1. - avg) * .8);                       // the sash frame
    alb = mix(alb, alb * 1.35 + vec3(.01), (1. - avg) * (1. - brk) * step(.78, f.y) * (1. - step(.85, f.y)) * step(.27, f.x) * step(f.x, .75) * step(.4, h21(vec2(hs * 37., 4.))));   // a gauged-brick / stone lintel (40% of houses have none)
    float sill = (1. - avg) * smoothstep(.255, .27, f.y) * (1. - smoothstep(.30, .315, f.y)) * step(.29, f.x) * step(f.x, .73) * step(.75, h21(cell * 1.9 + hs * 21.)) * step(1., cell.y) * step(.45, mix(.5, vn(vWall.xy * 3.), fz(3., vWall.xy)) + .1) * (1. - brk);   // 25% of the windows above the ground floor
    snowK = max(snowK, sill * .8);
    if (vSh.z > 0.) snowK = max(snowK, .9 * smoothstep(.45, .7, N.y));   // R7 S2: parapet-coping snow only as smooth full cover on up-facing faces (was a hard 0.4 m step over the whole upper wall: the camouflage blobs; the thin vertical coping line of the design measured worse: 9.8 / 8.8 % dark edges vs 7.5 / 5.6)
    if (vFr > .5 && abs(vInst.w) > .5 && abs(vInst.w) < 1.5 && vWall.y < 3.7) {   // shopfront: pilasters between lit glazed bays under a lighter painted fascia
      vec2 sg = vec2(vWall.x / 2.7 + hs * 17., vWall.y);
      float sf = fract(sg.x), sc = floor(sg.x), fwx = fwidth(sg.x) + 1e-4;
      float bay = cvr(.065, .935, sf, fwx) * smoothstep(.3, .5, vWall.y) * (1. - smoothstep(2.7, 3., vWall.y));
      float fas = smoothstep(3., 3.1, vWall.y);
      float hh = h21(vec2(sc, hs * 53.));
      vec3 gl = hh > .86 ? vec3(.45, .6, 1.) : hh > .72 ? vec3(1., .3, .2) : vec3(1.1, .7, .3);
      float fk = 1. - smoothstep(.5, 1.3, fwx * 2.7);
      float ty2 = (vWall.y - .3) / .8, bX = 1. - smoothstep(.02, .05 + fwx, abs(sf - .5)), bY = 1. - smoothstep(.02, .06 + fwidth(ty2), abs(fract(ty2 + .5) - .5));
      float bars = max(bX, bY) * fk;
      float on = step(.3, h21(vec2(sc + 3., hs * 11.))) * fk;
      alb = mix(alb, vec3(.012, .01, .008), bay);
      alb = mix(alb, vCol * 1.6, fas);
      alb = mix(alb, vCol * 1.2, bars * bay * .8);
      em = gl * bay * on * (1. - bars * .8) * .95 * (.9 + .1 * sin(uTime * 2. + hh * 30.));
    } else if (vFr > .5 && abs(vInst.w) > 1.5 && abs(vInst.w) < 3.5 && vWall.y < 9.5) {   // warehouse: stacked loading doors 1.8 x 2.4 m in every 6 m bay, with a lighter timber frame
      float fx = fract(vWall.x / 6. + hs * 5.) * 6., fy = fract(vWall.y / 3.05) * 3.05, dx = cvr(1.9, 3.7, fx, fwidth(fx)), dy = cvr(.1, 2.5, fy, fwidth(fy));
      float fx2 = cvr(1.75, 3.85, fx, fwidth(fx)) * cvr(.0, 2.65, fy, fwidth(fy));
      alb = mix(alb, vec3(.11, .075, .045), fx2 * .8);
      alb = mix(alb, vec3(.018, .013, .01), dx * dy * .95);
      float bayId = floor(vWall.x / 6. + hs * 5.);
      if (vWall.y < 3. && h21(vec2(bayId, hs * 7.)) < .15) em = vec3(1.1, .65, .28) * dx * dy * .6;
    }
    { float fy = fwidth(vWall.y), ct = vWall.z;                                         // R6 B2: a lighter cornice band .35 m deep with a dark shadow line under it (half the houses, while it is wider than a pixel)
      float cw = step(h21(vec2(hs * 43., 6.)), .5) * (1. - smoothstep(.2, .35, fy)) * (1. - pl);
      alb *= 1. + .28 * cw * cvr(ct - .6, ct - .25, vWall.y, fy) - .32 * cw * cvr(ct - .88, ct - .6, vWall.y, fy);
      alb *= 1. + .15 * bm * clamp(bu * 1.6, -1., 1.) * smoothstep(.5, 1., abs(bu)); }
    if (kind > .5) alb *= .8;
  } else if (kind < 2.5) {                            // slate roof with settled snow
    if (abs(vSh.x - 3.) < .5 && Nf.y < .55) {          // mansard slope: slate with a row of dormer windows
      vec2 g = vec2(vWall.x / 2.7 + hs * 17., vWall.y / 3.05);
      vec2 fw = fwidth(g) + 1e-4, cell = floor(g), f = g - cell;
      float cov = cvr(.33, .67, f.x, fw.x) * cvr(.25, .7, f.y, fw.y);
      float hc = h21(cell + floor(hs * 97.) * vec2(11.1, 5.3)), avg = smoothstep(.5, 1.3, max(fw.x, fw.y));
      alb = vec3(.034, .037, .05) * (.8 + .5 * mix(.5, vn(vW.xz * 2.5 + vW.y), fz(2.5, vW.xz)));
      float lt = mix(step(hc, vInst.y * 1.2) * cov, vInst.y * .17, avg);
      em = mix(vec3(1.05, .6, .24), vec3(1., .78, .45), h21(cell * 1.7)) * lt * 1.1;
      alb = mix(alb, vec3(.008, .011, .02), cov * (1. - avg));
    } else {
      // R6 R2: roof exposure as lines, not patches. Snow covers the roof (about 92 %); slate shows only as a broken eave line, a ridge line and a sooty ring round the stacks, each at least 1 px wide and gone beyond a pixel (fwidth).
      float ns = vn(vW.xz * .33 + hs * 9.) * .6 + mix(.5, vn(vW.xz * 1.4), fz(1.4, vW.xz)) * .4;
      float rf = 1. - smoothstep(.2, .6, max(fwidth(vW.x), fwidth(vW.z)) * .7);
      float nsHF = vn(vW.xz * 1.6 + hs * 9.);
      float flatR = vSh.x > 3.5 ? 1. : 0., rh = h21(vec2(hs * 29., 3.));
      float tile = step(.6, rh) * step(rh, .85);                                           // R6 B2: red-brown tile 25 %, lead / flat 15 % of the flat roofs (a hash of the house, no new attribute)
      float lead = flatR * step(h21(vec2(hs * 31., 5.)), .4);
      float cov = clamp(vInst.z + .3 + flatR * .1, 0., 1.) * (1. - lead * .6) * smoothstep(.2, .42, N.y);   // R8 S2: smooth cover on every roof plane (the .45-.7 ramp left the 35-45 degree slopes bare slate; the noise step is gone)
      float vly = abs(vSh.x - 2.) < .5 ? (1. - smoothstep(.15, .35, abs(vRf.y) * vRf.w)) * rf : 0.;
      cov *= 1. - vly;
      float rl = 1. - smoothstep(.25, .43, fwidth(vW.x));                                  // a .3 m line under .7 px is dropped
      float ev = (1. - smoothstep(.25, .25 + max(.15, 1.5 * fwidth(vWall.y)), vWall.y - vWall.z)) * .55 * step(.4, vn(vec2(vWall.x * .35 + hs * 7., 2.)));
      float rd = (1. - smoothstep(.12, .12 + max(.1, 1.5 * fwidth(vRf.y * vRf.w)), abs(vRf.y) * vRf.w)) * .5 * step(.5, h21(vec2(hs * 5., 1.)));
      float sx = min(abs(vRf.x + .29), abs(vRf.x - .25)) * vRf.z, sdn = abs(vRf.y) * vRf.w;
      float rg = (1. - smoothstep(.5, 1.6, sx)) * (1. - smoothstep(0., 1.8, sdn)) * .45 * step(.5, h21(vec2(hs * 7., 1.))) * ((vRf.y > 0.) == (h21(vec2(hs * 7., 2.)) > .5) ? 1. : 0.);
      float ex = min(ev + rd + rg, .6) * rl;
      vec3 sn = vec3(.42, .47, .6) * (.9 + .2 * ns);
      sn = mix(sn, sn * vec3(.97, .9, .86), tile) * (1. - .1 * rd * (1. - rl));
      sn += vec3(.05, .01, 0.) * tile * ev * (1. - rl) * 2.;                               // mid and far tile roofs: a red 1 px eave line
      vec3 slt = mix(vec3(.05, .055, .07), vec3(.075, .04, .03), tile);
      alb = mix(vec3(.03, .034, .045) * (.8 + .5 * mix(.5, vn(vW.xz * 2.5), fz(2.5, vW.xz))), sn, cov);
      alb = mix(alb, slt, ex);
      em += sn * cov * (1. - ex) * vec3(.17, .19, .25);   // R8 S2: a cold sky fill on the snow so a slope facing away from the moon stays snow, not slate
      alb = mix(alb, vec3(.035, .03, .028), min(rg * rl / .45, 1.) * .6 * cov);          // soot ring
      alb = mix(alb, vec3(.012, .013, .016), vly * .9);
    }
  } else if (kind < 3.5) {                            // chimney stack
    alb = vCol * .55 * (.7 + .6 * mix(.5, vn(vWall.xy * 3.), fz(3., vWall.xy)));
  } else {                                            // chimney cap: snow
    alb = vec3(.32, .37, .48);
  }
  vec3 col = alb * irr(N);
  col += (min(alb, vec3(.09)) * .5 + .02) * irr(vec3(0., 1., 0.)) * uBounce * (1. - max(N.y, 0.)) * (.6 + .4 * (1. - smoothstep(0., 9., vW.y - ${GY.toFixed(2)}))) * (1. - .9 * gk);   // snow bounce: the vertical walls pick up light from the white ground
  col = max(col, alb * vec3(.55, .62, .75) * irr(vec3(0., 1., 0.)) * .35 * (1. - .9 * gk));   // a cold ambient floor: the darks lean green-grey, not black
  col = mix(col, vec3(.26, .30, .38) * irr(vec3(0., 1., 0.)), snowK);   // ledge snow
  col += alb * vec3(1., .55, .22) * .2 * exp(-(vW.y - ${GY.toFixed(2)}) / 3.5);   // gas-lamp glow on the lower storeys
  float fg = fogF(vW, uFogK);
  col = mix(col, fogC(vW), fg) + em * mix(1., .3, fg);
  gl_FragColor = vec4(outC(col), 1.);
}`;

const LAND_VS = /* glsl */`
attribute vec3 color; attribute vec3 aLm; varying vec3 vN, vW, vC, vP; varying vec3 vLm;
void main(){ vP = position; vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = color; vLm = aLm; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const LAND_FS = /* glsl */`
varying vec3 vN, vW, vC, vP; varying vec3 vLm;
${COMMON}
const vec2 CC0 = vec2(${C0.x.toFixed(1)}, ${C0.z.toFixed(1)});
void main(){   // vLm = (fog scale: < 1 keeps a landmark's contrast at a distance, emissive: > 0 a lit window / brazier, < 0 a floodlight glow rising from below)
  vec3 N = normalize(vN); vec3 alb = vC * (.8 + .4 * vn(vW.xz * .3 + vW.y * .2));
  float sn = smoothstep(.55, .85, N.y) * step(2., vW.y) * (vLm.z > 2.5 && vLm.z < 3.5 ? 0. : 1.);   // mode 3: sooty ballast / deck, no snow
  alb = mix(alb, vec3(.45, .5, .62), sn * .8);
  vec3 col = alb * irr(N);
  if (vLm.z > 5.5 && vLm.z < 6.5) col *= .35 + 1.1 * pow(max(dot(N, normalize(vec3(-1., 0., -.3))), 0.), .8);   // mode 6: a gasholder bell: the side toward the town's glow is lit, the far side dark
  col += alb * vec3(1., .55, .25) * .22 * exp(-max(vW.y, 0.) / 38.);                            // lit from below by the town
  float fg = fogF(vW, uFogK * vLm.x);
  vec3 em = vLm.y > 0. ? vC * vLm.y : vC * (-vLm.y) * vec3(1., .86, .66) * (.25 + .75 * (1. - smoothstep(4., 26., vW.y))) * (.4 + .6 * max(N.y, 0.));
  if (vLm.z > 3.5 && vLm.z < 4.5) {                                                                  // mode 4: the skyline strip: window specks on a 2.7 x 3.05 m grid, 4% lit
    float an = atan(vW.z - CC0.y, vW.x - CC0.x) * length(vW.xz - CC0);
    vec2 g = vec2(an / 2.7, (vW.y + .3) / 3.05), cl = floor(g), f = fract(g), fw = fwidth(g);
    float lit = step(h21(cl * 1.3 + 7.), .04) * step(.3, f.x) * step(f.x, .7) * step(.3, f.y) * step(f.y, .78) * step(N.y, .3);
    em += vec3(1.05, .6, .24) * mix(lit, .008, smoothstep(.4, 1., max(fw.x, fw.y))) * 1.4;
    col *= 1. - .62 * step(.3, f.x) * step(f.x, .7) * step(.3, f.y) * step(f.y, .78) * step(N.y, .3) * (1. - smoothstep(.4, 1., max(fw.x, fw.y)));   // R8: dark panes: the school reads as a windowed brick block, not a tan slab
  }
  if (vLm.z > 6.5) { float pu = mod(vP.x + 13.5, 10.) / 9. * 6., pf = fract(pu), pane = smoothstep(.1, .2, pf) * (1. - smoothstep(.8, .9, pf)); em *= mix(pane, .7, smoothstep(.4, 1., fwidth(pu))); }   // mode 7: a carriage's window strip, six panes with dark frames, a uniform average when small
  col = mix(col, fogC(vW), fg) + em * mix(1., .5, fg);
  gl_FragColor = vec4(outC(col), 1.);
}`;

const GROUND_VS = /* glsl */`varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const GOXX = (C0.x - MAP_SPAN / 2).toFixed(1), TBXX = '-470';   // (for the river streaks in the ground shader: the wharf lamp grid and the Tower Bridge x)
const GROUND_FS = /* glsl */`
uniform sampler2D uMap; uniform vec3 uO;
varying vec3 vW;
${COMMON}
float rzv(float x){ return 585. + 55. * sin(x / 310. + .6) + 28. * sin(x / 127. + 2.); }
float rhw(float x){ return 95. + 18. * sin(x / 190. + 1.); }
float streak(vec2 F, vec2 P, float k, float H){   // R8 S3: a lamp's reflection hangs straight down the screen from the lamp's foot to its mirror image (a vertical column, min 44 px, 6-9 segments, 1.3 px wide), not along the ground
  vec3 v0 = (viewMatrix * vec4(P.x, vW.y, P.y, 1.)).xyz, v1 = (viewMatrix * vec4(P.x, vW.y - H, P.y, 1.)).xyz, vf = (viewMatrix * vec4(vW, 1.)).xyz;   // view space: x / -z, y / -z is the screen position up to the focal scale, which the per-pixel step (fwidth) cancels
  if (v0.z > -.5 || v1.z > -.5) return 0.;
  vec2 n0 = v0.xy / -v0.z, n1 = v1.xy / -v1.z, nf = vf.xy / -vf.z, pp = vec2(fwidth(nf.x), fwidth(nf.y)) + 1e-7;
  float dxp = abs(nf.x - n0.x) / pp.x, dyp = (n0.y - nf.y) / pp.y, len = clamp((n0.y - n1.y) / pp.y * 4., 44., 120.), sg = len / 6.;
  float s = (1. - smoothstep(.3, .85, dxp)) * smoothstep(0., 1., dyp) * (1. - smoothstep(.6 * len, len, dyp));
  float br = step(.2, h21(vec2(floor(dyp / sg), floor(uTime * .3 + h21(floor(P)) * 9.))));
  return s * br * k;
}

void main(){
  vec4 m = texture2D(uMap, (vW.xz - uO.xy) / uO.z);
  float n = vn(vW.xz * .08) * .5 + vn(vW.xz * .33) * .3 + mix(.5, vn(vW.xz * 1.6), fz(1.6, vW.xz)) * .2;
  vec3 snow = vec3(.24, .28, .37) * (.72 + .4 * n);
  float dcm = length(vW.xz - cameraPosition.xz);
  vec2 pq = vW.xz - vec2(-85., -290.);
  float pm = (1. - smoothstep(75., 100., abs(pq.x))) * (1. - smoothstep(70., 90., abs(pq.y)));   // R8 S1: the opening plaza (x -170..0, z -210..-370)
  vec3 road = mix(snow * mix(.42, .3, pm) * vec3(.95, .93, .9), vec3(.075, .07, .08) * (.8 + .4 * n), smoothstep(120., 420., dcm) * (1. - pm));   // near streets are grey trodden snow, far ones stay dark so the network still reads from the opening
  vec3 alb = mix(snow, road, clamp(m.r * 1.2, 0., .85));
  { float rdm = clamp(m.r * 1.4, 0., 1.) * (1. - smoothstep(.62, .8, m.r) * .0);   // R6 F2: trodden roads: mottled slush and cart ruts along both street axes (the open bright snow of the plaza is road and lamp pool, not ground to build on)
    float tr = max(vn(vec2(vW.x * 2.2, vW.z * .12)), vn(vec2(vW.x * .12, vW.z * 2.2)));
    alb *= mix(1., .72 + .5 * mix(.5, vn(vW.xz * .45), fz(.45, vW.xz)), rdm) * (1. - (.28 + .12 * (1. - smoothstep(380., 420., dcm))) * smoothstep(.62, .72, tr) * rdm * fz(2.2, vW.xz)); }
  float yk = smoothstep(.08, .3, m.r) * (1. - smoothstep(.62, .8, m.r)) * (1. - smoothstep(150., 420., dcm));   // R5 Y1: a walled yard / alley is trodden grey-brown snow, a third darker than the open snow, lighter in the corners
  alb = mix(alb, snow * .55 * vec3(.92, .88, .84) * (.85 + .35 * vn(vW.xz * .45)), yk * (1. - .5 * smoothstep(.45, .6, m.r)));
  alb = mix(alb, snow * .3 * vec3(.95, .93, .9), pm * .85);   // R8 S1: trodden plaza snow, about .3
  if (pm > .01) {   // R8 S1: wide dark cart ruts and foot tracks round the market on the main road (4-9 m wide: 8-20 px from the t=26 camera)
    float rxm = -29. + 6. * sin(vW.z / 150.), dX = vW.x - rxm;
    float mud = 1. - smoothstep(5.5, 9., abs(dX)), rut = 1. - smoothstep(1.1, 2.4, abs(abs(dX) - 3.3));
    float ft = max(1. - smoothstep(1.2, 2.6, abs(vW.z + 297. - 9. * sin(vW.x / 21.))), max(1. - smoothstep(1.2, 2.6, abs(vW.z + 276. - 7. * sin(vW.x / 17. + 2.))), 1. - smoothstep(1.2, 2.6, abs(vW.z + 318. - 8. * sin(vW.x / 19. + 4.))))) * (1. - smoothstep(30., 70., abs(dX)));
    float trk = max(max(rut * .95, mud * .55), ft * .8) * (.75 + .25 * vn(vW.xz * .8));
    alb = mix(alb, vec3(.03, .026, .022) * (.8 + .4 * n), trk * pm * .9); }
  vec3 up = vec3(0., 1., 0.);
  vec3 col = alb * irr(up);
  col += alb * vec3(1., .56, .24) * m.g * .8;                    // gas-lamp pools on the snow
  float rsO = 0.;
  if (m.b > .02) {                                                 // the river: near-black water with moon glints and the odd lantern shimmer
    float gl = pow(vn(vW.xz * vec2(.9, .35) + vec2(uTime * .06, 0.)), 6.) * .6 + pow(vn(vW.xz * 2.7 - uTime * .05), 10.) * .5;
    vec3 water = vec3(.006, .010, .02) + uMoonE * gl * .025 + vec3(.02, .028, .045) * .35;
    float lx0 = floor((vW.x - ${GOXX} - 40.) / 32. + .5) * 32. + ${GOXX} + 40., rs = 0.;
    for (int q = -1; q <= 1; q++) { float lx = lx0 + float(q) * 32.; rs += streak(vW.xz, vec2(lx, rzv(lx) + rhw(lx) + 3.), 1., 3.5) + streak(vW.xz, vec2(lx, rzv(lx) - rhw(lx) - 3.), 1., 3.5); }
    for (int q = 0; q < 4; q++) rs += streak(vW.xz, vec2(${TBXX}. + (q < 2 ? -18. : 18.), rzv(${TBXX}.) + (mod(float(q), 2.) < .5 ? -41. : 41.)), 2.2, 16.);   // deck braziers
    for (int q = 0; q < 2; q++) rs += streak(vW.xz, vec2(${TBXX}., rzv(${TBXX}.) + (q == 0 ? -41. : 41.)), 2.2, 40.);   // the lamps of the towers
    rsO = rs * smoothstep(.02, .5, m.b);   // R7 S5: the streaks are added after the fog mix (the 600-1400 m fog ate them at .18 gain)
    col = mix(col, water, smoothstep(.02, .5, m.b));
  }
  float fg = fogF(vW, uFogK);
  gl_FragColor = vec4(outC(mix(col, fogC(vW), fg) + vec3(1., .62, .3) * 2.2 * min(rsO, 1.) * (1. - .4 * fg)), 1.);
}`;

const DOME_VS = /* glsl */`varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * (modelMatrix * vec4(position, 1.)); }`;
const DOME_FS = /* glsl */`
varying vec3 vD;
${COMMON}
void main(){
  vec3 d = normalize(vD); float e = d.y;
  vec3 hor = skyFogCol(vec3(d.x, 0., d.z));
  float t = pow(clamp(e * 1.7, 0., 1.), .6);
  vec3 col = mix(hor, vec3(.0035, .0055, .0135), t);
  col += uWarm * .9 * exp(-max(e, 0.) * 22.);                      // the lit town glows into the smog
  float az = atan(d.x, d.z);
  float dsp = (az - ${SP_AZ.toFixed(4)}) / .06;
  col += uWarm * .45 * exp(-dsp * dsp) * exp(-max(e, 0.) * 14.);   // the City glow behind St Paul's: the dome reads against light
  if (cameraPosition.y < 24.) {                                    // seen from the roofs: one ragged smog band lying on the skyline, brown, 2.6 degrees +- 1, with a faint glow above its soft top
    float top = .046 + .016 * vn(vec2(az * 7., 3.)) + .008 * vn(vec2(az * 23., uTime * .01));
    float band = 1. - smoothstep(top - .014, top + .010, e);
    col = mix(col, smogC(d), .72 * band);
    col += smogC(d) * .25 * (1. - smoothstep(top, top + .05, e));
  }
  vec2 sp = vec2(atan(d.x, d.z) * 190., e * 190.);
  vec2 sc = floor(sp); float hh = h21(sc);
  float star = step(.9965, hh) * smoothstep(.1, .4, e) * (.35 + .65 * h21(sc + 7.)) * (.7 + .3 * sin(uTime * 2. + hh * 99.));
  vec2 sf = fract(sp) - .5; star *= smoothstep(.5, .1, length(sf));
  col += vec3(.55, .62, .85) * star * .5;
  gl_FragColor = vec4(outC(col), 1.);
}`;

const LAMP_VS = /* glsl */`
attribute float aS; attribute vec3 aC; attribute vec3 aV; attribute float aSpan; uniform float uPx; varying float vA; varying vec3 vW; varying vec3 vC;
uniform float uTime; uniform vec3 uTr1P, uTr1D, uTr2P, uTr2D;
void main(){
  vec3 p = position; float sp = length(aV);
  if (aSpan < 0.) { bool t2 = aV.x > .5; vec3 P = t2 ? uTr2P : uTr1P, D = t2 ? uTr2D : uTr1D; if (P.y < -50.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; } p = P + D * position.x + vec3(0., position.y, 0.); sp = 0.; }   // a train's own lights: (x along the train, height) from its origin
  else
  if (sp > 0.) { p += aV / sp * (fract(uTime * sp / aSpan + fract(position.x * .0131 + position.z * .0071)) - .5) * aSpan; if (aSpan < 30.) p.y += .12 * abs(sin(uTime * 5.5 + position.x * 3.1 + position.z * 1.7)); }   // R5 L1: a walker's lantern bobs   // a cab / coster's lantern rolling along its street
  float kk = position.x * .9 + position.z * .7, aS2 = aS;
  if (aSpan > 0. && sp == 0. && aS < 2.5) { p.x += .25 * sin(uTime * 3.1 + kk); p.z += .25 * cos(uTime * 2.9 + kk); }   // R6 M2: a hung lantern sways (cart and figure lanterns)
  float fkr = 1.;
  if (aSpan >= 0.) { float fj = fract(sin(dot(vec2(floor(uTime * 7. + kk), kk), vec2(12.9898, 78.233))) * 43758.5453), fj2 = fract(sin(dot(vec2(floor(uTime * 2.3 + kk * .37), kk), vec2(39.3468, 11.135))) * 24634.6345);
    fkr = 1. + (aS > 10. ? .06 : .2) * (.45 * (sin(uTime * 1.7 + kk * 2.3) + sin(uTime * 3.9 + kk * 1.3) + sin(uTime * 8.3 + kk * .7)) / 3. + (fj - .5) + .8 * (fj2 - .5)); aS2 = aS * fkr; }   // R8: a gas flame: hashed jitter at 7 Hz and 2.3 Hz over three unrelated sines, +-20 % (non-periodic)
  vec4 mv = viewMatrix * vec4(p, 1.); float d = max(-mv.z, .5);
  aS2 *= 1. - .35 * smoothstep(80., 120., d) * step(aS, 10.);   // R7 S4: the halo shrinks 35 % beyond 80 m: the far lamps stop reading as balls on bare snow
  float px = aS2 * uPx / d, ps = clamp(px, 2.4, aS > 10. ? 240. : 26.);
  vA = min(1., (px / ps) * (px / ps)) * (aS > 10. ? 1. : clamp(fkr, .6, 1.4)); vW = p; vC = aC;
  gl_PointSize = ps; gl_Position = projectionMatrix * mv;
}`;
const LAMP_FS = /* glsl */`
varying float vA; varying vec3 vW; varying vec3 vC;
${COMMON}
void main(){
  vec2 c = gl_PointCoord - .5; float r = length(c) * 2.;
  float a = exp(-r * r * 4.) * (1. - smoothstep(.8, 1., r));
  float fg = fogF(vW, 1.);
  gl_FragColor = vec4(vC * (1. - .78 * fg) * uComp, a * vA + (h21(gl_FragCoord.xy) - .5) * .004);
}`;

const SMOKE_VS = /* glsl */`
uniform float uTime; uniform vec3 uTrainP, uTrainP2, uTrainD, uTrainD2;
attribute vec3 aC; attribute vec4 aP; varying vec2 vUv; varying float vA; varying vec3 vW; varying float vSeed; varying vec3 vK;
void main(){
  float ph = fract(aP.y + uTime * aP.z);
  bool dom = aP.x < 0., trn = aP.x >= 0. && aP.x < .1, hz = aP.x >= .1 && aP.x < .2;   // dom: a kitchen / parlour chimney (aP.w >= 10: a near plume, R6 S2); trn: a steam plume; hz: the static haze band (R6 S2); else a factory chimney
  float sz = abs(aP.x) * (.45 + 2.3 * ph) * .6, hp = ph * 11., ty = 2.; vec2 s2 = vec2(0.);
  float nearP = dom && aP.w > 9.5 ? 1. : 0., wk = aP.w - nearP * 10.;
  float rs = fract(wk * 31.), sd = fract(wk * 83.) * 6.2832;
  vec3 c = aC + vec3(1.0, .55, .25) * ph * aP.w * 11.;
  float al = sin(ph * 3.14159) * .75;
  if (dom) {
    float rise = nearP > .5 ? 7. + 3. * rs : 5.5 + 2.5 * rs, lean = (.15 + .15 * fract(wk * 47.)) * rise;   // R5 S1: a short cone that bends 15-30 % and smears flat into the smog band; R6 S2: the near plumes rise 7-10 m and are wide enough to read
    float tp = smoothstep(.55, 1., ph), w = abs(aP.x) * (.25 + .9 * ph);
    float sw = nearP * sin(uTime * .2 + sd) * .6 * ph;                                    // R6 M2: a lateral drift of the near plumes
    c = aC + vec3(0., ph * rise, 0.) + vec3(.8, 0., .6) * lean * ph + vec3(sin(ph * 5. + sd), 0., cos(ph * 4. + sd)) * .4 * ph + vec3(.8, 0., .6) * 2.5 * tp + vec3(-.6, 0., .8) * sw;
    s2 = vec2(w * (1. + (4. + nearP) * tp), max(w * 2., rise * .12) * (1. - .7 * tp));
    al = (nearP > .5 ? .62 : .45) * smoothstep(0., .1, ph) * (1. - smoothstep(.7, 1., ph));
    hp = ph * rise; ty = nearP > .5 ? 3. : wk > 1.5 ? .25 : 0.;
  } else if (trn) {
    bool t2 = aP.w > .5; vec3 tp = t2 ? uTrainP2 : uTrainP, td = t2 ? uTrainD2 : uTrainD;
    c = tp - td * ph * 34. + vec3(0., ph * 12., 0.) + vec3(sin(ph * 6. + aP.y * 20.), 0., cos(ph * 5. + aP.y * 20.)) * ph * 1.6;
    sz = aP.x * 55. * (.55 + 1.5 * ph); al = sin(ph * 3.14159) * .38 * smoothstep(8., 40., length(c - cameraPosition)); ty = 1.; hp = ph;   // R8 S3: half the size, under half the alpha, gone within 8-40 m of the eye (it was a 100 px white disc)
  } else if (hz) {                                                                          // the haze band: a wide soft brown strip, fixed in the world, camera-facing
    c = aC; s2 = vec2(aP.x * 400., aP.x * 40.) ; al = aP.z; ty = 4.; hp = 10.; ph = .5;
  } else {
    float rise = ph * 22. * aP.w, tt = smoothstep(.6, 1., ph);                              // R6 S2: a factory plume 12-27 m tall, widening x2.2 over its top 40 %, drifting east .5 m per metre of rise
    c = aC + vec3(.5 * rise, rise, .15 * rise) + vec3(sin(ph * 4. + aP.y * 30.) * 2., 0., 0.);
    sz *= .8; hp = ph * 20.; s2 = vec2(sz * (1. + 1.2 * tt), sz * 1.6 * (1. - .3 * tt));
    al = sin(ph * 3.14159) * .55;
  }
  if (s2.x == 0.) s2 = vec2(sz);
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 wp = c + r * position.x * s2.x + u * position.y * s2.y;
  vUv = position.xy; vA = al; vW = wp; vSeed = aP.y * 17.; vK = vec3(ty, hp, ph);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`;
const SMOKE_FS = /* glsl */`
varying vec2 vUv; varying float vA; varying vec3 vW; varying float vSeed; varying vec3 vK;
${COMMON}
void main(){
  float r = length(vUv);
  float sq = floor(vSeed * 4096. + .5) / 4096.;   // R7 S1
  float n = vn(vUv * 3. + sq) * .6 + vn(vUv * 7. - sq) * .4;
  vec3 dir = normalize(vW - cameraPosition), sg = smogC(dir);
  float fg = fogF(vW, 1.);
  if (vK.x > 3.5) {                                                                                // the haze band: sg, a soft ellipse
    float ah = smoothstep(1., .2, r + (n - .5) * .5) * vA;
    gl_FragColor = vec4(sg * .95 * uComp, ah * (1. - .5 * fg)); return;
  }
  float a = smoothstep(1., .3, r + (n - .5) * (vK.x > 1.5 || vK.x < .5 ? .3 : .55)) * vA;                                          // noise-eroded, soft-edged
  vec3 col; float above = 0.;
  if (vK.x > .5 && vK.x < 1.5) {                                                                  // a steam plume: paler than coal smoke, lit from below by the firebox
    a = exp(-r * r * 3.2) * (1. - smoothstep(.7, 1., r)) * (.65 + .7 * n) * vA;   // R8: a gaussian falloff, soft edge
    col = vec3(.075, .072, .068) + vec3(.2, .09, .03) * max(1. - vK.z * 1.6, 0.);
    col = mix(col, fogC(vW), fg * .3);
  } else if (vK.x > 2.5) {                                                                         // R6 S2: a near plume: a soft grey-brown a little LIGHTER than the sky behind it (lit by the town's glow), warm only over the pot
    above = smoothstep(.03, .09, dir.y);
    vec3 sk = skyFogCol(dir);
    col = max(sg * .95, sk * 1.0 + vec3(.002)) + vec3(.05, .03, .015) * (1. - smoothstep(0., 4., vK.y));
    col = mix(col, fogC(vW), fg * .6);
    a *= 1. - .45 * above;
    gl_FragColor = vec4(col * uComp, a * (1. - .3 * fg)); return;
  } else {                                                                                         // coal smoke: dark brown-grey, a warm glow only just over the pot, then the smog colour
    float lk = step(.2, vK.x) * step(vK.x, .3);
    vec3 under = vec3(.02, .01, .005) * (1. - smoothstep(0., 1.5, vK.y)) + vec3(.10, .05, .02) * lk * (1. - smoothstep(0., 3., vK.y));
    col = mix(vec3(.07, .06, .05) + under, sg * .8, smoothstep(.4, 3.2, vK.y));   // R5 S1: the foot is dark, the colour is the band's by mid column
    col = mix(col, sg * .95, smoothstep(.5, .9, vK.z) * step(vK.x, .3));
    col = mix(col, fogC(vW), fg * .8);
    above = smoothstep(.03, .09, dir.y);                                                            // above the smog band the sky is darker: the smudge fades out (alpha), it is never drawn darker than the sky
    if (vK.x > 1.5) col = mix(sg * .9, sg * 1.1, n);                                              // R6 S2: a factory column takes the band's colour, a little lighter in its eddies
  }
  gl_FragColor = vec4(col * uComp, a * (1. - .35 * fg) * (1. - .85 * above));
}`;

// ---------------------------------------------------------------- geometry helpers
function houseGeometry(stacks, pots, hipped = true) {   // unit house: x -.5..+.5 (along the terrace), z -.5..+.5 (depth), y 0..1 walls. `kind`: 0 wall, 1 gable end, 2 roof, 3 stack, 4 cap, 5 pot card.
  // The roof is a 5-row x 4-column grid whose heights / hip are set per instance in the vertex shader (aShape: type, hip, parapet): `mph` = (column, row, flag) for roof vertices;
  // flag: 1 wall top (rises into a parapet), 2 stack base, 3 stack top (+ .1 per stack index; pot cards carry their v in mph.x and u in mph.y)
  const P = [], Nn = [], K = [], Mp = [];
  const tri = (a, b, c, n, k, m) => { [a, b, c].forEach((v, i) => { P.push(...v); Nn.push(...n); K.push(k); Mp.push(...m[i]); }); };
  const quad = (a, b, c, d, n, k, m) => { tri(a, b, c, n, k, [m[0], m[1], m[2]]); tri(a, c, d, n, k, [m[0], m[2], m[3]]); };
  const W0 = [0, -1, 0], W1 = [0, -1, 1];
  quad([-.5, 0, .5], [.5, 0, .5], [.5, 1, .5], [-.5, 1, .5], [0, 0, 1], 0, [W0, W0, W1, W1]);
  quad([.5, 0, -.5], [-.5, 0, -.5], [-.5, 1, -.5], [.5, 1, -.5], [0, 0, -1], 0, [W0, W0, W1, W1]);
  quad([.5, 0, .5], [.5, 0, -.5], [.5, 1, -.5], [.5, 1, .5], [1, 0, 0], 1, [W0, W0, W1, W1]);
  quad([-.5, 0, -.5], [-.5, 0, .5], [-.5, 1, .5], [-.5, 1, -.5], [-1, 0, 0], 1, [W0, W0, W1, W1]);
  const XN = [-.5, -.5, .5, .5], ZN = [-.52, -.3, 0, .3, .52];
  const V = (c, r) => [[XN[c], 1, ZN[r]], [c, r, 0]];
  const nzv = new THREE.Vector3(0, .52, RF).normalize();
  for (const c of hipped ? [0, 1, 2] : [1]) {   // (the un-hipped variant skips the two zero-width hip strips)
    for (const [ra, rb] of [[4, 3], [3, 2]]) { const A = V(c, ra), B = V(c + 1, ra), C = V(c + 1, rb), D = V(c, rb); quad(A[0], B[0], C[0], D[0], [0, nzv.y, nzv.z], 2, [A[1], B[1], C[1], D[1]]); }
    for (const [ra, rb] of [[0, 1], [1, 2]]) { const A = V(c + 1, ra), B = V(c, ra), C = V(c, rb), D = V(c + 1, rb); quad(A[0], B[0], C[0], D[0], [0, nzv.y, -nzv.z], 2, [A[1], B[1], C[1], D[1]]); }
  }
  { const r = (rw) => V(3, rw), l = (rw) => V(0, rw);   // the gable ends (pentagon fans; they collapse to nothing on a hipped roof)
    const f = (g, o, n, order) => { for (let i = 1; i < 4; i++) tri(g(order[0])[0], g(order[i])[0], g(order[i + 1])[0], n, 1, [g(order[0])[1], g(order[i])[1], g(order[i + 1])[1]]); };
    f(r, 0, [1, 0, 0], [4, 0, 1, 2, 3]); f(l, 0, [-1, 0, 0], [0, 4, 3, 2, 1]); }
  stacks.forEach(([cx, cz, w, d, h], si) => {   // stacks: centre x / z, width, depth, height above the ridge
    const y0 = 1 + RF * 0.55, y1 = 1 + RF + h, x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, B = [0, -1, 2], T = [0, -1, 3 + si * .1];
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], 3, [B, B, T, T]);
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], 3, [B, B, T, T]);
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], 3, [B, B, T, T]);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], 3, [B, B, T, T]);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], 4, [T, T, T, T]);
    if (pots && si === 0) {   // two crossed cards, each two-faced: the pots are cut out of them in the fragment shader
      const ww = w * 1.35, dd = d * 1.35, bt = (v, u) => [v, u, 3 + si * .1];
      for (const sg of [1, -1]) {
        const xa = cx - ww / 2, xb = cx + ww / 2, za = cz - dd / 2, zb2 = cz + dd / 2;
        if (sg > 0) quad([xa, y1, cz], [xb, y1, cz], [xb, y1, cz], [xa, y1, cz], [0, 0, 1], 5, [bt(0, 0), bt(0, 1), bt(1, 1), bt(1, 0)]);
        else quad([xb, y1, cz], [xa, y1, cz], [xa, y1, cz], [xb, y1, cz], [0, 0, -1], 5, [bt(0, 1), bt(0, 0), bt(1, 0), bt(1, 1)]);
        if (sg > 0) quad([cx, y1, zb2], [cx, y1, za], [cx, y1, za], [cx, y1, zb2], [1, 0, 0], 5, [bt(0, 1), bt(0, 0), bt(1, 0), bt(1, 1)]);
        else quad([cx, y1, za], [cx, y1, zb2], [cx, y1, zb2], [cx, y1, za], [-1, 0, 0], 5, [bt(0, 0), bt(0, 1), bt(1, 1), bt(1, 0)]);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(K, 1)); g.setAttribute('mph', new THREE.Float32BufferAttribute(Mp, 3));
  return g;
}

class Merge {   // collects transformed non-indexed geometries with a flat colour into one BufferGeometry; `fog` (< 1: keeps contrast at a distance) and `em` (> 0 lit, < 0 floodlit) ride along
  constructor() { this.p = []; this.n = []; this.c = []; this.l = []; this.tris = 0; }   // l: (fog, em, mode) per vertex
  add(geo, m, hex, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m);
    const col = new THREE.Color(hex), p = g.attributes.position.array, n = g.attributes.normal.array, fog = o.fog ?? 1, em = o.em ?? 0, mode = o.mode ?? 0;
    for (let i = 0; i < p.length; i++) { this.p.push(p[i]); this.n.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) { this.c.push(col.r, col.g, col.b); this.l.push(fog, em, mode); }
    this.tris += p.length / 9; g.dispose();
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aLm', new THREE.Float32BufferAttribute(this.l, 3)); return g; }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const mat = (x, y, z, sx, sy, sz, yaw = 0, rx = 0) => { _e.set(rx, yaw, 0, 'YXZ'); _q.setFromEuler(_e); return _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)).clone(); };
const BOX = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);   // base-anchored unit box
const CYL = (seg) => new THREE.CylinderGeometry(1, 1, 1, seg, 1).translate(0, 0.5, 0);

// ---------------------------------------------------------------- the build
export function createCityscape({ scene, moon, skyFill, boxes, resY }) {   // boxes: [x0, z0, x1, z1] of every mesh of the built map (world XZ)
  const rnd = mulberry(1888), rnd2 = mulberry(1889);   // rnd: the layout (unchanged order); rnd2: roof types, kits, smoke, courts, props
  const group = new THREE.Group(); group.name = 'cityscape'; group.visible = false;
  const stats = { near: 0, far: 0, lamps: 0, tris: 0, calls: 0 };

  // ---- occupancy grid (5 m cells over C0 +- 1200)
  const CELL = 2.5, GN = MAP_SPAN / CELL, GO = { x: C0.x - MAP_SPAN / 2, z: C0.z - MAP_SPAN / 2 };
  const occ = new Uint8Array(GN * GN);
  const cellOf = (x, z) => { const i = Math.floor((x - GO.x) / CELL), j = Math.floor((z - GO.z) / CELL); return i < 0 || j < 0 || i >= GN || j >= GN ? -1 : j * GN + i; };
  const rectCells = (cx, cz, L, D, yaw, fn, shrink = .15) => {   // the cells whose centre lies inside the oriented rect (long side L along (cos,-sin)); fn(cellIndex) -> false to stop; off-grid -> false
    const c = Math.cos(yaw), s = Math.sin(yaw), hl = L / 2 - shrink, hd = D / 2 - shrink, ex = Math.abs(c) * L / 2 + Math.abs(s) * D / 2, ez = Math.abs(s) * L / 2 + Math.abs(c) * D / 2;
    const i0 = Math.floor((cx - ex - GO.x) / CELL), i1 = Math.floor((cx + ex - GO.x) / CELL), j0 = Math.floor((cz - ez - GO.z) / CELL), j1 = Math.floor((cz + ez - GO.z) / CELL);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = GO.x + (i + .5) * CELL - cx, dz = GO.z + (j + .5) * CELL - cz, u = dx * c - dz * s, v = dx * s + dz * c;
      if (Math.abs(u) > hl || Math.abs(v) > hd) continue;
      if (i < 0 || j < 0 || i >= GN || j >= GN) return false;
      if (fn(j * GN + i) === false) return false;
    }
    return true;
  };
  const rectFree = (cx, cz, L, D, yaw) => rectCells(cx, cz, L, D, yaw, (ci) => occ[ci] === 0, .2);
  const rectMark = (cx, cz, L, D, yaw, v = 1) => { rectCells(cx, cz, L, D, yaw, (ci) => { occ[ci] = v; }, -.6); };   // (a hair oversize: every touched cell)
  const discMark = (x, z, r) => { const i0 = Math.floor((x - r - GO.x) / CELL), i1 = Math.floor((x + r - GO.x) / CELL), j0 = Math.floor((z - r - GO.z) / CELL), j1 = Math.floor((z + r - GO.z) / CELL); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (i < 0 || j < 0 || i >= GN || j >= GN) continue; const cx = GO.x + (i + .5) * CELL - x, cz = GO.z + (j + .5) * CELL - z; if (cx * cx + cz * cz <= r * r) occ[j * GN + i] = 1; } };

  // the built map (never touched): the footprint of every one of its meshes + a margin is reserved, and nothing is generated there (the gaps inside the map's bounds get town)
  const M = 7, exMask = new Uint8Array(GN * GN);
  for (const [x0, z0, x1, z1] of boxes) {
    const i0 = Math.max(0, Math.floor((x0 - M - GO.x) / CELL)), i1 = Math.min(GN - 1, Math.floor((x1 + M - GO.x) / CELL)), j0 = Math.max(0, Math.floor((z0 - M - GO.z) / CELL)), j1 = Math.min(GN - 1, Math.floor((z1 + M - GO.z) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) exMask[j * GN + i] = 1;
  }
  occ.set(exMask);
  // R6 F2: cells in the 3-7 m margin of the built map that lie outside the playable bounds (probe: nothing outside the collider box is reachable from the street spawn) are free for the late fill pass only (the layout streams keep M = 7: nothing else moves)
  const ringFree = new Uint8Array(GN * GN);
  { let bx0 = 1e9, bz0 = 1e9, bx1 = -1e9, bz1 = -1e9; for (const [x0, z0, x1, z1] of boxes) { if (x1 - x0 > 60 || z1 - z0 > 60) continue; bx0 = Math.min(bx0, x0); bz0 = Math.min(bz0, z0); bx1 = Math.max(bx1, x1); bz1 = Math.max(bz1, z1); }
    const m3 = new Uint8Array(GN * GN);
    for (const [x0, z0, x1, z1] of boxes) { const i0 = Math.max(0, Math.floor((x0 - 3 - GO.x) / CELL)), i1 = Math.min(GN - 1, Math.floor((x1 + 3 - GO.x) / CELL)), j0 = Math.max(0, Math.floor((z0 - 3 - GO.z) / CELL)), j1 = Math.min(GN - 1, Math.floor((z1 + 3 - GO.z) / CELL)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) m3[j * GN + i] = 1; }
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const ci = j * GN + i; if (!exMask[ci] || m3[ci]) continue; const x = GO.x + (i + .5) * CELL, z = GO.z + (j + .5) * CELL; if (x < bx0 - 4 || x > bx1 + 4 || z < bz0 - 4 || z > bz1 + 4) ringFree[ci] = 1; } }
  const inEx = (x, z) => { const ci = cellOf(x, z); return ci < 0 || exMask[ci] === 1; };
  // the river and its wharf apron stay clear of houses
  for (let x = GO.x; x < GO.x + MAP_SPAN; x += 6) { const z = riverZ(x), hw = riverHW(x); for (let dz = -hw - 4; dz <= hw + 4; dz += 4) discMark(x, z + dz, 4); }

  // ---- landmarks reserve their ground first
  const resMask = new Uint8Array(GN * GN);   // ground the landmarks own: no street runs through it either
  const reserve = (x, z, L, D, yaw = 0) => { rectMark(x, z, L, D, yaw, 1); rectCells(x, z, L, D, yaw, (ci) => { resMask[ci] = 1; }, -.6); };
  const ROOF_EYE = { x: 1.9, z: 5.5 };
  const bearing = (x, z) => Math.atan2(x - ROOF_EYE.x, -(z - ROOF_EYE.z));   // clockwise from north (north = -z, east = +x)
  const wedgeOf = (x, z) => Math.floor((((bearing(x, z) * 180 / Math.PI + 22.5) % 360) + 360) % 360 / 45) % 8;   // 0 = N, 1 = NE, 2 = E ... 7 = NW
  const rnd3 = mulberry(1890);   // round 2: all new randomness (the layout and rnd2 streams are untouched)
  const ST_PAUL = { x: -1465, z: 317 };   // true size, 1500 m out at bearing 258 deg: beyond the town, so nothing is reserved
  const CHURCH = { x: -301, z: -59 };   // Christ Church Spitalfields: 310 m from the ridge at bearing 282 deg (true 287; nearer, so the spire clears the near roofs in WNW)
  reserve(CHURCH.x, CHURCH.z, 64, 38);
  const BR = { x: -470, towers: [riverZ(-470) - 41, riverZ(-470) + 41] };
  // gasholders: three big guide-frame holders at the Stepney works (ESE), two at the docks (SSE), one at Bow (ENE)
  const GASH = [[470, 120, 22], [545, 165, 20], [524, 78, 17], [120, 468, 24], [188, 498, 19], [790, -340, 30]];
  GASH.forEach(([x, z, r]) => reserve(x, z, r * 2 + 14, r * 2 + 14));
  // three board schools in the S / SE arc, each facing the ridge
  const SCHOOLS = [[152, 262], [40, 180], [-100, 284]].map(([x, z]) => { let best = null; for (let k = 0; k < 12 && !best; k++) { const xx = x + (k % 4 - 1.5) * 14, zz = z + Math.floor(k / 4) * 10; if (!inEx(xx, zz) && rectFree(xx, zz, 50, 24, 0)) best = { x: xx, z: zz }; } if (best) reserve(best.x, best.z, 50, 24); return best; }).filter(Boolean);
  // model dwellings (Katharine Buildings type, 1885-87): the first free spot near each mark
  const DWELL = [[60, 120], [-80, 150], [150, 90]].map(([bx, bz]) => { for (let k = 0; k < 81; k++) { const x = bx + ((k % 9) - 4) * 10, z = bz + (Math.floor(k / 9) - 4) * 10, yaw = k & 1 ? Math.PI / 2 : 0; if (!inEx(x, z) && rectFree(x, z, 46, 18, yaw)) { reserve(x, z, 46, 18, yaw); return { x, z, yaw }; } } return null; }).filter(Boolean);
  const FACT = [[255, -335, 3], [520, -300, 2], [810, -300, 3], [335, -640, 2], [700, -560, 3], [905, -50, 2], [560, 190, 2], [150, -205, 2], [-180, -390, 2], [420, 420, 2]];
  FACT.forEach(([x, z]) => reserve(x, z, 80, 50));

  // ---- streets
  const streets = [];   // {pts:[[x,z]...] (6 m steps), w, major}
  const resample = (f, a, b, step) => { const o = []; for (let t = a; t <= b; t += step) o.push(f(t)); return o; };
  const majors = [
    { w: 17, pts: resample((x) => [x, -158 + 26 * Math.sin(x / 270) + 12 * Math.sin(x / 91)], -1100, 1100, 8) },          // Whitechapel Road / Mile End Road
    { w: 17, pts: resample((x) => [x, 178 + 42 * Math.sin(x / 300 + 1) + 14 * Math.sin(x / 110)], -1100, 1100, 8) },         // Commercial Road
    { w: 14, pts: resample((z) => [-29 + 6 * Math.sin(z / 150), z], -1100, 520, 8) },                                       // the main road (continues the built one)
    { w: 12, pts: resample((x) => [x, -2.3 + 18 * Math.sin(x / 200) + 9 * Math.sin(x / 63)], 30, 1100, 8) },                // the lane eastward
    { w: 15, pts: resample((z) => [250 + 85 * Math.sin(z / 240) + 20 * Math.sin(z / 77), z], -1100, 540, 8) },              // Commercial Street / Brick Lane
    { w: 14, pts: resample((t) => [-350 + t * 0.78, -900 + t], 0, 1400, 8) },                                               // a diagonal (Mile End to the river)
    { w: 13, pts: resample((x) => [x, riverZ(x) - riverHW(x) - 30], -1100, 1100, 8) },                                      // Wapping Wall / Narrow Street along the north bank
    { w: 12, pts: resample((x) => [x, riverZ(x) + riverHW(x) + 30], -1100, 1100, 8) },                                      // the south bank
  ];
  const majG = new Uint8Array(GN * GN);
  for (const m of majors) for (const p of m.pts) { const r = 15, i0 = Math.floor((p[0] - r - GO.x) / CELL), i1 = Math.floor((p[0] + r - GO.x) / CELL), j0 = Math.floor((p[1] - r - GO.z) / CELL), j1 = Math.floor((p[1] + r - GO.z) / CELL); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (i >= 0 && j >= 0 && i < GN && j < GN) majG[j * GN + i] = 1; }
  const nearMajor = (x, z) => { const ci = cellOf(x, z); return ci >= 0 && majG[ci] === 1; };
  const okPoint = (x, z) => Math.hypot(x - C0.x, z - C0.z) < R_TOWN - 25 && !inEx(x, z) && Math.abs(z - riverZ(x)) > riverHW(x) + 8;
  const splitRuns = (pts, ok, minPts = 3) => { const runs = []; let cur = []; for (const p of pts) { if (ok(p)) cur.push(p); else { if (cur.length >= minPts) runs.push(cur); cur = []; } } if (cur.length >= minPts) runs.push(cur); return runs; };
  // majors, with the 6 m spacing the row walker wants
  const re6 = (pts) => { const o = [pts[0]]; let acc = 0; for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc >= 6) { o.push(pts[i]); acc = 0; } } return o; };
  majors.forEach((m, mi) => { for (const run of splitRuns(re6(m.pts), (p) => okPoint(p[0], p[1]), 4)) streets.push({ pts: run, w: m.w, major: true, mi }); });
  // irregular grid patches: each owns the ground nearest its centre; its streets stop at the seam to the next patch
  const patches = [];
  { const n = 17; for (let i = 0; i < n; i++) { const a = i * 2.399963 + .3, r = 120 + 880 * Math.sqrt((i + .5) / n); patches.push({ x: C0.x + Math.cos(a) * r * (1 + .1 * (rnd() - .5)), z: C0.z + Math.sin(a) * r * (1 + .1 * (rnd() - .5)), rot: rnd() * Math.PI, bx: 52 + rnd() * 36, bz: 40 + rnd() * 22, w: 6 + rnd() * 2.5, jit: rnd() }); } }
  const owner = (x, z) => { let best = 0, bd = 1e12; for (let i = 0; i < patches.length; i++) { const d = (x - patches[i].x) ** 2 + (z - patches[i].z) ** 2; if (d < bd) { bd = d; best = i; } } return best; };
  patches.forEach((P, pi) => {
    const c = Math.cos(P.rot), s = Math.sin(P.rot);
    for (const axis of [0, 1]) {   // axis 0: lines along u (spaced by bz), axis 1: lines along v (spaced by bx)
      const sp = axis ? P.bx : P.bz;
      for (let k = -14; k <= 14; k++) {
        if (rnd() < .1) continue;
        const off = k * sp + (rnd() - .5) * sp * .25;
        const pts = [];
        for (let t = -700; t <= 700; t += 6) {
          const u = axis ? off : t, v = axis ? t : off;
          pts.push([P.x + c * u - s * v, P.z + s * u + c * v]);
        }
        const ok = (p) => owner(p[0], p[1]) === pi && okPoint(p[0], p[1]) && !nearMajor(p[0], p[1]) && !(cellOf(p[0], p[1]) >= 0 && resMask[cellOf(p[0], p[1])]);
        for (const run of splitRuns(pts, ok, 3)) streets.push({ pts: run, w: P.w * (rnd() < .2 ? 1.5 : 1), major: false });
      }
    }
  });
  // mark every street as road (houses keep off it, plus a pavement)
  for (const st of streets) for (const p of st.pts) discMark(p[0], p[1], st.w / 2 + 1.5);

  // ---- the railway viaduct (London & Blackwall type): brick arches on two straight legs with a 12 degree kink at the main road, 125 m south of the ridge; houses keep to either side, streets pass under it
  const VIA = { pts: [[-420, 160], [-29, 128], [520, 70]], legs: [], bays: [], len: 0 };
  for (let li = 0; li < 2; li++) {
    const [ax, az] = VIA.pts[li], [bx, bz] = VIA.pts[li + 1], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, yaw = Math.atan2(-uz, ux), leg = { ax, az, ux, uz, len, yaw, s0: VIA.len, idx: new Set(), last: Math.ceil((len - 9) / 9) - 1 };   // last = the final bay's index: the remainder of the leg (len is not a multiple of 9) belongs to it, so the train does not blink off over the kink
    for (let i = 0; i * 9 < len - 9; i++) {
      const px = ax + ux * 9 * i, pz = az + uz * 9 * i, cx = px + ux * 4.5, cz = pz + uz * 4.5;
      if (inEx(cx, cz) || inEx(px, pz)) continue;
      VIA.bays.push({ x: cx, z: cz, px, pz, pier: occ[cellOf(px, pz)] === 0, yaw, ux, uz }); leg.idx.add(i);
    }
    rectMark((ax + bx) / 2, (az + bz) / 2, len, 11, yaw, 1); VIA.legs.push(leg); VIA.len += len;
  }
  const viaAt = (s) => { const L0 = VIA.legs[0], leg = s < L0.len ? L0 : VIA.legs[1], sl = leg === L0 ? s : s - L0.len; return { leg, sl, x: leg.ax + leg.ux * sl, z: leg.az + leg.uz * sl }; };

  // ---- houses along the streets (rows parallel to each street, front row first; the occupancy grid rejects overlaps)
  const near = [], mid = [], far = [], yards = [], cot = [], allRecs = []; let rowCounter = 0;
  const PAL = [0x6b4a34, 0x5a4636, 0x4a3b32, 0x7a5a40, 0x553a2c, 0x6e6252, 0x3f3833, 0x86705a];   // stock brick, soot, red, pale stucco (sRGB; converted below)
  const palC = PAL.map((h) => new THREE.Color(h));
  const lenOf = (pts) => { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c; };
  const sampleAt = (pts, cum, s) => { let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; } const t = (s - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]); return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * t, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * t]; };
  const placeRows = (st) => {
    const cum = lenOf(st.pts), total = cum[cum.length - 1];
    for (const side of [-1, 1]) for (let r = 0; r < 5; r++) {
      if (r === 1 && rnd() > .97) continue; if (r === 2 && rnd() > .9) continue; if (r === 3 && rnd() > .8) continue; if (r === 4 && rnd() > .5) continue;
      const D = 7.4 + rnd() * 1.6, off = st.w / 2 + 2.6 + r * (D + 1); rowCounter++;
      let s = rnd() * 4;
      while (s < total - 4) {
        const mp = sampleAt(st.pts, cum, s + 3); const dc = Math.hypot(mp[0] - C0.x, mp[1] - C0.z);
        const zone = dc < NEAR_R ? 0 : dc < MID_R ? 1 : 2;
        const L = zone === 0 ? 5 + rnd() * 1.3 : zone === 1 ? (4 + Math.floor(rnd() * 3)) * 5.8 : (7 + Math.floor(rnd() * 6)) * 5.8;
        if (s + L > total) break;
        const a = sampleAt(st.pts, cum, s), b = sampleAt(st.pts, cum, s + L), dx = b[0] - a[0], dz = b[1] - a[1], cl = Math.hypot(dx, dz);
        if (cl < L * .8) { s += L; continue; }
        const tx = dx / cl, tz = dz / cl, nx = -tz * side, nz = tx * side;
        const cx = (a[0] + b[0]) / 2 + nx * (off + D / 2), cz = (a[1] + b[1]) / 2 + nz * (off + D / 2), yaw = Math.atan2(-tz, tx);
        if (rnd() < .06) { s += L + 3 + rnd() * 5; continue; }   // a gap: alley / yard / vacant lot
        if (Math.hypot(cx - C0.x, cz - C0.z) < R_TOWN - 10 && rectFree(cx, cz, cl * .97, D, yaw)) {
          rectMark(cx, cz, cl, D, yaw);
          let fl = 1.6 + rnd() * 2.7 + (st.major ? .8 : 0); { const t = smooth(110, 300, dc); fl = Math.min(fl, 2.3 + (fl - 2.3) * t + 2 * t); }   // the rows around the built map stay <= ~2.3 storeys (about 7.4 m + roof): from the ridge (eye 10 m) the eye clears them and sees the town to the horizon; they rise back to full height from ~300 m
          const h = fl * 3.05 + .35;
          const pc = palC[Math.floor(rnd() * palC.length)], tint = .8 + rnd() * .4;
          const lit = (.1 + rnd() * .2) * (st.major ? 1.3 : 1) * (rnd() < .12 ? .25 : 1);
          const rec = { x: cx, z: cz, yaw, L: cl, h, D, r: pc.r * tint * .72, g: pc.g * tint * .72, b: pc.b * tint * .72, hs: rnd(), lit, snow: .62 + rnd() * .38, side, maj: st.major };
          // roof type / hip / parapet, shopfront and cross-gable all come from rnd2 so the layout above is untouched
          { const q = rnd2(), wap = st.mi === 6, flat = wap || (r === 0 && st.major && fl > 3.4 && rnd2() < .18);
            const wk0 = wedgeOf(cx, cz), mix = zone === 0 ? (wk0 >= 3 && wk0 <= 5 ? [.40, .58, .68, .90] : [.50, .70, .80, .93]) : zone === 1 ? [.35, .50, .75, .95] : [.60, .60, 1, 1];
            const tyOf = (m2) => { let t = flat ? 4 : q < m2[0] ? 0 : q < m2[1] ? 1 : q < m2[2] ? 2 : q < m2[3] ? 3 : 4; if (t === 3 && fl < (zone === 0 && wk0 >= 3 && wk0 <= 5 ? 2.4 : 2.8)) t = 2; return t; };
            const ty0 = tyOf(mix), hd = ty0 === 1 ? rnd2() : q * 7 % 1;   // (the old roof type decides which draw is consumed: the streams stay aligned)
            let ty = zone === 0 && wk0 >= 3 && wk0 <= 5 ? tyOf([.30, .46, .62, .88]) : ty0;   // R5 R1: mansards about 26 %, M-roofs about 16 % in the S arc
            rec.ty = ty; rec.hip = ty === 1 ? Math.min(.15 + hd * .2, 6 / cl) : 0; rec.par = ty === 2 ? 1.1 / h : ty === 4 ? .8 / h : 0;
            rec.shop = !wap && r === 0 && st.major && rnd2() < .55 ? -side : 0; if (wap && r <= 1) rec.shop = 2 * -side;   // aInst.w: front-face sign, x2 for a warehouse
            const wk = wedgeOf(cx, cz);
            if (zone === 0 && ty0 !== 3 && !rec.shop && rnd2() < (wk >= 3 && wk <= 5 ? .30 : .16)) { rec.yaw = yaw + Math.PI / 2; rec.L = D; rec.D = cl; rec.hip = 0; rec.xg = 1; }
            rec.rm = rec.xg ? 1.4 + rnd3() * .4 : .75 + rnd3() * .85;   // round 2: a per-house pitch and a height jitter (own stream)
            { const dr = Math.hypot(cx - ROOF_EYE.x, cz - ROOF_EYE.z), bd = (bearing(cx, cz) * 180 / Math.PI + 360) % 360, vista = bd > 168 && bd < 200 && dr < 130, hj = rnd3() - .5; rec.h += vista ? Math.min(hj, 0) : hj; if (zone === 0 && wk >= 3 && wk <= 5 && dr > 60 && dr < 180 && rnd3() < .17 && !vista) rec.h += 3.05; }   // R3e: the road vista and the board school stay open (no extra storey, no taller than average)   // cross-gable: the ridge runs back from the street
            yards.push([cx + nx * (D / 2 + 2.6), cz + nz * (D / 2 + 2.6), cl, 5.2, yaw]); }
          rec.xg2 = !!rec.xg; rec.rowId = rowCounter; allRecs.push(rec); (zone === 0 ? near : zone === 1 ? mid : far).push(rec);
        }
        s += L + (rnd() < .06 ? 2 + rnd() * 3 : .15);
      }
    }
  };
  streets.forEach(placeRows);
  // infill: back-to-back court cottages in the voids the rows leave (nothing generated here ever touches the built map: occ already holds its footprint)
  { let n = 0;
    for (let j = 0; j < GN && n < 650; j += 3) for (let i = 0; i < GN && n < 650; i += 3) {
      if (occ[j * GN + i]) continue;
      const x = GO.x + (i + .5) * CELL, z = GO.z + (j + .5) * CELL, dc = Math.hypot(x - C0.x, z - C0.z);
      if (dc > MID_R + 60 || rnd2() < .45) continue;
      const o = patches[owner(x, z)], yaw = o.rot + (rnd2() < .5 ? 0 : Math.PI / 2), L = 5 + rnd2() * 1.6, D = 3.8 + rnd2() * 1.2;
      if (!rectFree(x, z, L + .8, D + .8, yaw)) continue;
      rectMark(x, z, L + .8, D + .8, yaw); n++;
      const pc = palC[Math.floor(rnd2() * palC.length)], tint = .8 + rnd2() * .4, q = rnd2(), h = 6.45, ty = q < .45 ? 0 : q < .8 ? 1 : 2;
      cot.push({ x, z, yaw, L, h, D, r: pc.r * tint * .7, g: pc.g * tint * .7, b: pc.b * tint * .7, hs: rnd2(), lit: .08 + rnd2() * .16, snow: .7 + rnd2() * .3, ty, hip: ty === 1 ? .18 : 0, par: ty === 2 ? 1.1 / h : 0, shop: 0 });
    }
    stats.cottages = n; }
  // model dwellings: three 5-storey flat-roofed blocks with snow coping (their ground was reserved before the streets)
  for (const d of DWELL) { const pc = palC[1]; near.push({ x: d.x, z: d.z, yaw: d.yaw, L: 40, h: 17, D: 12, r: pc.r * .72, g: pc.g * .72, b: pc.b * .72, hs: rnd3(), lit: .35, snow: .85, ty: 4, hip: 0, par: .8 / 17, shop: 0, rm: 1 }); }
  stats.dwellings = DWELL.length;

  // ---- gas lamps: along every street, alternating sides (+ the river wharves)
  const lampPos = [], lampSize = [], lampCol = [], lampV = [], lampSpan = [];
  const addLamp = (x, y, z, size, r, g, b, vx = 0, vz = 0, span = 1) => { lampPos.push(x, y, z); lampSize.push(size); lampCol.push(r, g, b); lampV.push(vx, 0, vz); lampSpan.push(span); };
  for (const st of streets) {
    const cum = lenOf(st.pts), total = cum[cum.length - 1], step = st.major ? 21 : 27; let k = 0;
    for (let s = rnd() * step; s < total; s += step * (.85 + .3 * rnd()), k++) {
      const a = sampleAt(st.pts, cum, s), b = sampleAt(st.pts, cum, Math.min(total, s + 3)), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      for (const side of st.major ? [-1, 1] : [(k & 1) ? 1 : -1]) addLamp(a[0] - dz / l * side * (st.w / 2 + .3), 3.7, a[1] + dx / l * side * (st.w / 2 + .3), 3.2, 2.4, 1.3, .55);
    }
  }
  // wharf lanterns along both banks
  for (let x = GO.x + 40; x < GO.x + MAP_SPAN - 40; x += 32) for (const sd of [-1, 1]) { const z = riverZ(x) + sd * (riverHW(x) + 3); if (Math.hypot(x - C0.x, z - C0.z) < R_TOWN - 30) addLamp(x, 3.5, z, 1.4, 2., 1.1, .5); }

  // cabs, carts and costers: lanterns rolling along the main roads (positions advance in the lamp shader), and the market's orange glow over the High Street and Spitalfields
  for (const st of streets) {
    if (!st.major || st.pts.length < 12) continue;
    const cum = lenOf(st.pts), total = cum[cum.length - 1], n = Math.min(4, Math.floor(total / 60));
    for (let k = 0; k < n; k++) {
      const s0 = rnd2() * total, a = sampleAt(st.pts, cum, s0), b = sampleAt(st.pts, cum, Math.min(total, s0 + 4)), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, sp = (1.4 + rnd2() * 1.8) * (rnd2() < .5 ? -1 : 1), off = (rnd2() - .5) * st.w * .6;
      if (Math.hypot(a[0] - C0.x, a[1] - C0.z) > 700) continue;
      addLamp(a[0] - dz / l * off, 2.1, a[1] + dx / l * off, 1.05, 2.1, 1.15, .5, dx / l * sp, dz / l * sp, Math.min(120, total * .8));
    }
  }
  { let k = 0;   // twenty more lanterns rolling along the minor streets within 300 m
    for (const st of streets) {
      if (st.major || st.pts.length < 10 || k >= 20) continue;
      const cum = lenOf(st.pts), total = cum[cum.length - 1], s0 = rnd3() * total, a = sampleAt(st.pts, cum, s0), b = sampleAt(st.pts, cum, Math.min(total, s0 + 4));
      if (Math.hypot(a[0] - ROOF_EYE.x, a[1] - ROOF_EYE.z) > 300 || rnd3() < .7) continue;
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, sp = (1.2 + rnd3() * 1.4) * (rnd3() < .5 ? -1 : 1);
      addLamp(a[0], 2.1, a[1], .9, 2.1, 1.15, .5, dx / l * sp, dz / l * sp, Math.min(90, total * .8)); k++;
    }
  }
  for (let x = -230; x <= 230; x += 21) addLamp(x, 6, -168 + 26 * Math.sin(x / 270) + 12 * Math.sin(x / 91) + (rnd2() - .5) * 20, 36 + rnd2() * 10, .1, .05, .016);   // the market glow over Whitechapel Road
  for (let k = 0; k < 8; k++) addLamp(-340 + (rnd2() - .5) * 120, 7, -150 + (rnd2() - .5) * 60, 30 + rnd2() * 12, .12, .06, .02);   // ... and Spitalfields market

  // ---- landmark geometry (merged: one draw call)
  // landmarks go into 4 frustum-culled merges by bearing quadrant from the ridge (N / E / S / W): a view only pays for the quadrant it faces (same material: no program)
  const LMs = { N: new Merge(), E: new Merge(), S: new Merge(), W: new Merge() };
  const LM = { add(geo, m, hex, o) { const x = m.elements[12], z = m.elements[14], b = ((bearing(x, z) * 180 / Math.PI + 360 + 45) % 360); LMs['NESW'[Math.floor(b / 90) % 4]].add(geo, m, hex, o); }, get tris() { return LMs.N.tris + LMs.E.tris + LMs.S.tris + LMs.W.tris; } };
  const lin = (h) => new THREE.Color(h);
  // St Paul's at true size (no floodlight in 1888): nave + choir, transept, west portico in two tiers, west towers with open lanterns, a 43 m peristyle drum, attic, a 34 m lead dome, lantern and cross to 111 m
  { const { x, z } = ST_PAUL, K = 1.15, stone = 0x9a968e, haze = 0x6f6c66, dark = 0x6f7176, lead = 0x4a5260, O = { fog: .9 }, Od = { fog: .9 }, Dm = { fog: .25 }, Dt = { fog: .25, em: -.04 };   // Ludgate Hill (+15 m), scaled x1.15; the body is hazed, the drum, dome and lantern keep their contrast
    const pm = (dx, y, dz, sx, sy, sz, yaw = 0) => mat(x + dx * K, 15 + y * K, z + dz * K, sx * K, sy * K, sz * K, yaw);
    LM.add(new THREE.CylinderGeometry(70, 260, 15.3, 18, 1).translate(0, 7.35, 0), mat(x, 0, z, 1, 1, 1), 0x1a1c22, { fog: .9, mode: 3 });   // the hill (mode 3: no snow, a dark rise in the haze)
    const pr = (len, wid, ht) => { const sh = new THREE.Shape(); sh.moveTo(-wid / 2, 0); sh.lineTo(wid / 2, 0); sh.lineTo(0, ht); const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); return g; };   // gable prism along z
    LM.add(BOX, pm(0, 0, 0, 158, 30, 34), haze, O); LM.add(BOX, pm(0, 0, 0, 38, 30, 76), haze, O);   // nave + choir, transept
    LM.add(BOX, pm(-50, 30, 0, 100, 1.6, 30), 0x5c5d62, Od);                                          // lead roof
    LM.add(BOX, pm(66, 0, 0, 12, 14, 104), 0x24262c, { fog: .8 });                                      // R6 T2: a dark roof band of the City in front of the east end: the dome stands on a skyline mass
    for (let k = 0; k < 8; k++) { const a8 = k / 8 * TAU; addLamp(x + Math.cos(a8) * 22.4 * K, 15 + 49 * K, z + Math.sin(a8) * 22.4 * K, 1.4, 2., 1.1, .5); }   // the lit drum ring
    LM.add(BOX, pm(0, 30, 0, 36, 1.6, 74), 0x5c5d62, Od);
    for (const t of [0, 1]) for (let k = 0; k < 8; k++) LM.add(CYL(6), pm(-83, t * 10, (k - 3.5) * 4, .9, 10, .9), haze, O);   // the west front: two tiers of eight columns
    LM.add(BOX, pm(-83, 0, 0, 3, 20, 32), 0x77746d, Od); LM.add(BOX, pm(-83, 20, 0, 4, 3, 34), haze, O); LM.add(pr(4, 34, 8).rotateY(-Math.PI / 2), pm(-83, 23, 0, 1, 1, 1), haze, O);   // portico wall, entablature, pediment
    for (const dz of [-19, 19]) {                                                                      // the west towers: stone to 50 m, two open lantern stages, cupola
      LM.add(BOX, pm(-76, 0, dz, 9, 50, 9), haze, O); LM.add(BOX, pm(-76, 50, dz, 6.4, 8, 6.4), dark, Od); LM.add(BOX, pm(-76, 58, dz, 5, 5, 5), dark, Od);
      LM.add(CYL(8), pm(-76, 63, dz, 2.4, 4, 2.4), lead, Od);
    }
    LM.add(CYL(24), pm(0, 30, 0, 21.5, 20, 21.5), 0x85827b, Dm);                                       // the drum
    for (let k = 0; k < 24; k++) { const a2 = k / 24 * TAU; LM.add(BOX, pm(Math.cos(a2) * 22.4, 30, Math.sin(a2) * 22.4, 1.5, 19, 1.5), stone, { fog: .25, em: -.03 }); }   // the peristyle: 24 columns
    LM.add(CYL(24), pm(0, 49, 0, 22.4, 1.4, 22.4), stone, Dm); LM.add(CYL(24), pm(0, 50, 0, 19.5, 5, 19.5), 0x85827b, Dm);   // entablature, attic
    LM.add(new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i2) => { const a2 = i2 / 8 * 1.26; return new THREE.Vector2(17 * Math.cos(a2), 30 * Math.sin(a2)); }), 28), pm(0, 55, 0, 1, 1, 1), lead, { fog: .25 });   // the dome, 55 to 85 m
    LM.add(CYL(10), pm(0, 85, 0, 3.6, 14, 3.6), stone, Dm); LM.add(new THREE.ConeGeometry(3.2, 7, 10).translate(0, 3.5, 0), pm(0, 99, 0, 1, 1, 1), lead, Dm);   // lantern, cupola
    LM.add(new THREE.SphereGeometry(1.3, 6, 4), pm(0, 107, 0, 1, 1, 1), 0x2a2a2e, Dm); LM.add(BOX, pm(0, 107, 0, .5, 4.5, .5), 0x2a2a2e, Dm); LM.add(BOX, pm(0, 109.2, 0, 3, .5, .5), 0x2a2a2e, Dm);   // ball and cross
  }
  // Christ Church, Spitalfields (Hawksmoor): the palest, tallest stone mass in the west -- portico, nave, a 26 m tower, belfry and an octagonal broach spire to 64 m
  { const { x, z } = CHURCH, st = 0xa49f95, dk = 0x8b867c, o = { fog: .28 }, ol = { fog: .28, em: -.06 };
    const pr = (len, wid, ht) => { const sh = new THREE.Shape(); sh.moveTo(-wid / 2, 0); sh.lineTo(wid / 2, 0); sh.lineTo(0, ht); const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); g.rotateY(-Math.PI / 2); return g; };   // a gable prism along x
    LM.add(BOX, mat(x + 6, 0, z, 46, 20, 18), st, o); LM.add(pr(46, 18.6, 7), mat(x + 6, 20, z, 1, 1, 1), 0x6a6a6e, o);   // nave and its slate roof
    for (let i = 0; i < 4; i++) LM.add(CYL(6), mat(x - 24, 0, z + (i - 1.5) * 4.4, .7, 12, .7), st, ol);   // the portico columns
    LM.add(BOX, mat(x - 24, 12, z, 3, 2.2, 18), st, o); LM.add(pr(3, 18, 4.2), mat(x - 24, 14.2, z, 1, 1, 1), st, o);   // entablature and pediment (end-on)
    LM.add(BOX, mat(x - 15, 0, z, 12, 26, 12), st, ol);                                              // tower: stage 1 (to 26 m)
    LM.add(BOX, mat(x - 15, 26, z, 9, 10, 9), dk, ol);                                               // belfry (to 36 m)
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { LM.add(BOX, mat(x - 15 + cx * 4.2, 26, z + cz * 4.2, 1.3, 11.5, 1.3), st, o); LM.add(new THREE.ConeGeometry(.9, 3.4, 4).translate(0, 1.7, 0), mat(x - 15 + cx * 4.2, 37.5, z + cz * 4.2, 1, 1, 1), st, o); }
    LM.add(new THREE.ConeGeometry(4.2, 26, 8).translate(0, 13, 0), mat(x - 15, 36, z, 1, 1, 1), st, { fog: .28, em: -.04 });   // the octagonal broach spire, 36 to 62 m
    LM.add(BOX, mat(x - 15, 62, z, .4, 2.4, .4), dk, o);                                              // the vane
    addLamp(x - 26, 3.4, z - 8, 2.2, 2.4, 1.3, .55); addLamp(x - 26, 3.4, z + 8, 2.2, 2.4, 1.3, .55);
  }
  // board schools (1870 Act, a London School Board "three-decker"): 42 x 16 m block to 20 m eaves in pale yellow stock brick, three Queen Anne gables, a steep snowy slate roof, a bell turret and tall stair windows. They face the ridge (north).
  { const brick = 0x372e27, slate = 0x2c2e33, trim = 0x4c453c;   // R7 S4: soot-darkened yellow stock (was a pale tan that read as a cardboard warehouse from altitude)
    const prism = (len, wid, ht) => { const sh = new THREE.Shape(); sh.moveTo(-wid / 2, 0); sh.lineTo(wid / 2, 0); sh.lineTo(0, ht); const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); return g; };   // along z
    for (const sc of SCHOOLS) {
      LM.add(BOX, mat(sc.x, 0, sc.z, 42, 20, 16), brick, { fog: .6, mode: 4 }); LM.add(prism(42, 16.4, 7).rotateY(-Math.PI / 2), mat(sc.x, 20, sc.z, 1, 1, 1), slate, { fog: .6 });
      for (const gx of [-13, 0, 13]) { LM.add(BOX, mat(sc.x + gx, 0, sc.z - 8.6, 9, 24, 3), brick, { fog: .6 }); LM.add(prism(3.2, 9.4, 4.4), mat(sc.x + gx, 24, sc.z - 8.6, 1, 1, 1), slate, { fog: .6 }); LM.add(BOX, mat(sc.x + gx, 10, sc.z - 10.2, 9.4, .6, .5), trim, { fog: .6 }); LM.add(BOX, mat(sc.x + gx, 20, sc.z - 10.2, 9.4, .6, .5), trim, { fog: .6 }); }
      LM.add(BOX, mat(sc.x, 25, sc.z, 2.6, 8, 2.6), brick, { fog: .6 }); LM.add(new THREE.ConeGeometry(2.2, 4, 4).translate(0, 2, 0).rotateY(Math.PI / 4), mat(sc.x, 33, sc.z, 1, 1, 1), slate, { fog: .6 });   // the bell turret, to 37 m
      for (const sx of [-19, 19]) LM.add(BOX, mat(sc.x + sx, 20, sc.z + 3, 1.7, 12, 1.7), 0x4a3b32, { fog: .6 });   // two tall stacks, to 32 m
      for (let k = -3; k <= 3; k++) for (const fy of [3.5, 8.5, 13.5]) if (rnd3() < .3) LM.add(BOX, mat(sc.x + k * 5.4, fy, sc.z - 8.1, 1.6, 3.2, .3), 0xffb660, { fog: .8, em: .6 });   // a few lit class-room windows (the caretaker's fire)
    }
  }
  // R8 S1: the market on the main road in the opening plaza, built to read from the t=26 camera (~150 m): 10 stalls at 2x the R7 size (3.2 m deep, 5.6 m long, 3.4 m to the eaves) in two rows either side of the carriageway over 40 m, a self-lit awning, a glowing counter strip, two lantern boxes (em 3) and a lantern Point each (its pool is baked into the ground map), 5 handcarts down the middle and one 44 m ground-glow Point. 0 calls: the existing LM merge and lamp Points.
  { const pri = (len, wid, ht) => { const sh = new THREE.Shape(); sh.moveTo(-wid / 2, 0); sh.lineTo(wid / 2, 0); sh.lineTo(0, ht); const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); return g.rotateY(-Math.PI / 2); };
    const AW = pri(5.6, 4.6, 1.3), AW2 = pri(5.8, 2.6, .9), AWs = [0x7a3a2a, 0xc8b898, 0x2e5a44, 0x8a6a30], rx = (z) => -29 + 6 * Math.sin(z / 150), MZ = -292, Y90 = Math.PI / 2;
    for (let i = 0; i < 10; i++) {
      const sd = i < 5 ? 1 : -1, k = i % 5, z = MZ - 16 + k * 8 + sd * 1.5, x = rx(z) + sd * 5.6, yw = Y90 + ((i * 37) % 5 - 2) * .03;
      LM.add(BOX, mat(x, 0, z, 5.6, 3.4, 3.2, yw), 0x4a3b2e, { fog: .3, em: .06 });
      LM.add(AW, mat(x, 3.4, z, 1, 1, 1, yw), AWs[i % 4], { fog: .3, em: .5 }); LM.add(AW2, mat(x - sd * .6, 3.6, z, 1, 1, 1, yw), AWs[(i + 1) % 4], { fog: .3, em: .5 });
      LM.add(BOX, mat(x - sd * 1.65, .9, z, .15, .6, 4.8), 0xffb660, { fog: .3, em: 1.8 });
      for (const dz of [-2.3, 2.3]) LM.add(BOX, mat(x - sd * 1.9, 2.7, z + dz, .6, .6, .6), 0xffb660, { fog: .3, em: 3 });
      addLamp(x - sd * 1.9, 3.3, z, 5, 2.4, 1.3, .6);
    }
    for (let i = 0; i < 5; i++) { const z = MZ - 16 + i * 8 + 4, x = rx(z) + (i % 2 ? 1.4 : -1.4);
      LM.add(BOX, mat(x, .8, z, 1.6, 1.1, 3.2), 0x3a2e24, { fog: .3 }); LM.add(CYL(8), mat(x, .5, z, 1.8, .14, .14, 0, Math.PI / 2), 0x1a1714, { fog: .3 });
      LM.add(BOX, mat(x, 1.9, z - 1.4, .5, .5, .5), 0xffb660, { fog: .3, em: 3 }); addLamp(x, 2.4, z - 1.4, 3, 2.4, 1.3, .6); }
    addLamp(rx(MZ), 5, MZ, 44, .22, .11, .035);
  }
  // Tower Bridge under construction (1886-94). R5 T1: a squat lattice (22 m wide on 48 m of height) standing on a timber staging on a wide stone pier with cutwaters, a derrick with a raking jib over the river,
  // eight lamp points a tower. No scaffold poles, no steam cranes (they made the pylon noise).
  { const stone = 0x8a8274, wood = 0x3a3228, iron = 0x3a3e44, F = { fog: .22 }, qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), ax = new THREE.Vector3(0, 1, 0), az = new THREE.Vector3(0, 0, 1), bx1 = new THREE.BoxGeometry(1, 1, 1), tri3 = new THREE.CylinderGeometry(1, 1, 1, 3, 1).translate(0, .5, 0);
    const diag = (cx, cy, cz, len, ang, yaw, th, hex) => { qa.setFromAxisAngle(ax, yaw); qb.setFromAxisAngle(az, ang); qa.multiply(qb); LM.add(bx1, _m.compose(_p.set(cx, cy, cz), qa, _s.set(len, th, th)).clone(), hex, F); };
    BR.towers.forEach((tz, ti) => {   // R6 T2: staggered towers (68 / 55 m), a stone-clad lower stage 1.45 x the frame width under a timber staging band, tower 1 stopped at three bays with the top bay open
      const x = BR.x, top = ti === 0 ? 68 : 55, H = 11, DK = 25.5, GD = ti === 0 ? [34, 46, 58, top - 1] : [34, 44];
      LM.add(BOX, mat(x, -1, tz, 34, 7, 42), 0x3b3631, { fog: .25 });                                  // the pier, top 6 m over the water
      for (const sg of [-1, 1]) LM.add(tri3, mat(x + sg * 21.5, -1, tz, 24.2, 7, 9, sg > 0 ? Math.PI / 2 : -Math.PI / 2), 0x3b3631, { fog: .25 });   // cutwaters
      LM.add(BOX, mat(x, 6, tz, 32, 18, 32), 0x6b665e, { fog: .3, em: .08 });                          // the stone-clad lower stage, to 24 m, 32 m wide against the 22 m frame
      LM.add(BOX, mat(x, 24, tz, 34, 1.5, 34), 0x8a6a40, { fog: .25, em: .25 });                       // the timber staging band
      LM.add(BOX, mat(x, 24.6, tz, 34.3, .3, 34.3), 0x4a3320, { fog: .25 });                           // plank lines
      for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { LM.add(BOX, mat(x + cx * H, DK, tz + cz * H, 2.6, top - DK, 2.6), iron, F); addLamp(x + cx * 16, DK + .8, tz + cz * 16, 1.6, 2.2, 1.2, .5); }   // the four corner columns; braziers on the band
      for (const gy of GD) for (const sg of [-1, 1]) { LM.add(BOX, mat(x, gy - .8, tz + sg * H, 2 * H, 1.6, 1.6), iron, F); LM.add(BOX, mat(x + sg * H, gy - .8, tz, 1.6, 1.6, 2 * H), iron, F); }
      for (const [y0, y1] of [[DK, GD[0]], [GD[0], GD[1]]]) { const dh = y1 - y0, cy = (y0 + y1) / 2;
        for (const dg of [-1, 1]) { const ang = Math.atan2(dh, 2 * H - 2.6) * dg, ln = Math.hypot(dh, 2 * H - 2.6); diag(x, cy, tz - H, ln, ang, 0, 1.0, iron); diag(x + H, cy, tz, ln, ang, Math.PI / 2, 1.0, iron); } }
      if (ti === 0) {   // the big derrick: a mast on the top girder and a jib at 38 degrees over the river, a hook line, lamps at the hook, the tip and mid-jib
        const mx = x + 4, my = top - 1, ang = .663, jl = 30, tipx = mx + Math.cos(ang) * jl, tipy = my + 1 + Math.sin(ang) * jl;
        LM.add(BOX, mat(mx, my, tz, 1.0, 14, 1.0), wood, F); diag(mx + Math.cos(ang) * jl / 2, my + 1 + Math.sin(ang) * jl / 2, tz, jl, ang, 0, .9, wood);
        LM.add(BOX, mat(tipx, tipy - 10, tz, .15, 10, .15), 0x1a1714, F); LM.add(BOX, mat(tipx - .6, tipy - 11.2, tz - .6, 1.2, 1.2, 1.2), 0x2a2622, F);
        LM.add(BOX, mat(tipx - 1, tipy, tz - 1, 2, 2, 2), 0xff9a40, { fog: .7, em: 1.2 }); addLamp(tipx, tipy + 1.2, tz, 5, 2.6, 1.3, .5);
        addLamp(tipx, tipy - 11, tz, 2, 2.6, 1.3, .5); addLamp(mx + Math.cos(ang) * jl * .5, my + 1 + Math.sin(ang) * jl * .5 + .6, tz, 2, 2.4, 1.2, .5); addLamp(mx + Math.cos(ang) * jl * .8, my + 1 + Math.sin(ang) * jl * .8 + .6, tz, 2, 2.4, 1.2, .5);
      } else { LM.add(BOX, mat(x - 4, top - 1, tz, 1.2, 9, 1.2), wood, F); diag(x - 4 - 5, top - 1 + 8 + 3, tz, 12, .52, Math.PI, .7, wood); LM.add(BOX, mat(x - 10, top + 9, tz - 1, 2, 2, 2), 0xff9a40, { fog: .7, em: 1.2 }); addLamp(x - 10, top + 10.2, tz, 4, 2.6, 1.3, .5); }
      for (const gy of [GD[0] + 8, top - 1]) for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) addLamp(x + cx * H, gy, tz + cz * H, 1.3, 2.2, 1.1, .45);
      for (let k = 0; k < 6; k++) addLamp(x + (k < 3 ? -11 : 11), 7.4, tz + ((k % 3) - 1) * 12, 2.2, 2.4, 1.3, .5);   // caisson-work lights along the pier deck
    });
  }
  // ships moored along both banks (hull, masts, yards): 26 of them drawn (the layout stream still draws all 38)
  { const hull = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), mastG = new THREE.CylinderGeometry(1, 1, 1, 3, 1, true).translate(0, .5, 0), none = { add() {} }; let n = 0;
    for (let i = 0; i < 38; i++) {
      const x = GO.x + 120 + rnd() * (MAP_SPAN - 240), sd = rnd() < .5 ? -1 : 1, z = riverZ(x) + sd * (riverHW(x) - 16 - rnd() * 14);
      if (Math.hypot(x - C0.x, z - C0.z) > R_TOWN - 40 || Math.abs(x - BR.x) < 50) continue;
      const len = 26 + rnd() * 22, w = 6 + rnd() * 3, yaw = (rnd() - .5) * .08, hc = rnd() < .5 ? 0x24211f : 0x2b2622, L = n++ < 18 ? LM : none, mk = L === LM;
      L.add(hull, mat(x, 0, z, len, 4.2, w, yaw), hc); L.add(hull, mat(x - len * .5 - 3, 0.2, z, 7, 3.4, w * .6, yaw), hc);
      const masts = 2 + (rnd() < .6 ? 1 : 0);
      for (let k = 0; k < masts; k++) { const mx = x + (k - (masts - 1) / 2) * len * .3, mh = 20 + rnd() * 14; L.add(mastG, mat(mx, 3, z, .3, mh, .3, yaw), 0x2a2622); L.add(BOX, mat(mx, 3 + mh * .72, z, .3, .3, w * 1.7, yaw), 0x2a2622); }
      const lamp = rnd() < .55;
      if (mk) { if (lamp) addLamp(x + len * .42, 6, z, 1.1, 2., 1.2, .55); for (let k = 0; k < 2; k++) addLamp(x - len * .2 + k * len * .4, 4.6, z, 1., 1.6, .95, .5); }
    }
  }
  // gasholders: column-guided frames (open 3-sided columns, ring girders in two tiers) round a tall bell that is almost full on a winter evening, with a snow-capped crown and a lit rim
  const prismG = new THREE.CylinderGeometry(1, 1, 1, 3, 1, true).translate(0, .5, 0);
  for (const [x, z, r] of GASH) {
    const H = 42, n = 24, iron = 0x484c52;
    for (let i = 0; i < n; i++) { const a = i / n * TAU; LM.add(prismG, mat(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, 1.2, H, 1.2, -a), iron, { fog: .55 }); }   // 2.4 m columns: they bunch toward both silhouette edges, the round cue
    for (const gy of [15, 30, 42]) LM.add(new THREE.TorusGeometry(r, 1.1, 3, 48).rotateX(Math.PI / 2), mat(x, gy, z, 1, 1, 1), 0x5a5e64, { fog: .55 });
    for (let k = 0; k < 24; k++) { const a4 = k / 24 * TAU; addLamp(x + Math.cos(a4) * r, 42.5, z + Math.sin(a4) * r, 1.4, 2.0, 1.1, .5); }   // R4 L2: a dotted ellipse on the top girder: the round frame
    const bh = H * .45 * (.92 + .16 * rnd());   // the bell stands low: the upper tier of columns is free against the sky
    LM.add(CYL(20), mat(x, 0, z, r - 1.4, bh, r - 1.4), 0x56585a, { fog: .55, mode: 6 });
    LM.add(new THREE.SphereGeometry(1, 20, 2, 0, TAU, 0, Math.PI / 2), mat(x, bh, z, r - 1.4, 2.6, r - 1.4), 0x3a3e46, { fog: .5 });   // the crown: its up-facing normals take the roof snow
    LM.add(new THREE.TorusGeometry(r - 1.4, .7, 3, 24).rotateX(Math.PI / 2), mat(x, bh + .2, z, 1, 1, 1), 0xb08a5a, { fog: .6, em: .7 });   // the lit rim
    for (let k = 0; k < 16; k++) { const a3 = k * TAU / 16 + .25; addLamp(x + Math.cos(a3) * (r + 3), 4, z + Math.sin(a3) * (r + 3), 2.2, 2., 1.1, .5); }   // a ring of twelve lights round the base: it reads as an ellipse
  }
  // factory chimneys with sheds
  const smokeSrc = [];
  for (const [x, z, n] of FACT) {
    for (let i = 0; i < n; i++) {
      const cx = x + (i - (n - 1) / 2) * 17 + (rnd() - .5) * 6, cz = z + (rnd() - .5) * 18, h = 38 + rnd() * 34, rb = 1.9 + rnd() * .9, rt = rb * (.55 + .1 * rnd());
      LM.add(new THREE.CylinderGeometry(rt, rb, h, 10, 1).translate(0, h / 2, 0), mat(cx, 0, cz, 1, 1, 1), 0x4a3f38); LM.add(new THREE.CylinderGeometry(rt * 1.2, rt, 1.2, 10).translate(0, h + .6, 0), mat(cx, 0, cz, 1, 1, 1), 0x2e2a28);
      smokeSrc.push([cx, h + 1, cz]);
    }
    for (let k = 0; k < 2 + Math.floor(rnd() * 3); k++) {
      const sx = x + (rnd() - .5) * 60, sz = z + (rnd() - .5) * 36, yaw = (Math.floor(rnd() * 4)) * Math.PI / 2 + (rnd() - .5) * .06, sl = 26 + rnd() * 36, sw = 14 + rnd() * 14, sh = 9 + rnd() * 8;
      LM.add(BOX, mat(sx, 0, sz, sl, sh, sw, yaw), 0x2f2c2c);
      LM.add(new THREE.CylinderGeometry(.01, 1, 1, 3, 1).rotateZ(Math.PI / 2).translate(0, 0, 0), mat(sx, sh + sw * .12, sz, sl, sw * .24, sw, yaw), 0x242424);
      for (let w = 0; w < 3; w++) addLamp(sx + (rnd() - .5) * sl * .8, 3 + rnd() * 4, sz + (rnd() - .5) * sw, 1.6, 2., 1.1, .5);
    }
  }
  // church spires scattered through the town
  for (let i = 0, got = 0; i < 80 && got < 9; i++) {
    const a = rnd() * TAU, r = 160 + rnd() * 760, x = C0.x + Math.cos(a) * r, z = C0.z + Math.sin(a) * r;
    if (!rectFree(x, z, 36, 22, 0) || Math.abs(z - riverZ(x)) < riverHW(x) + 30) continue; reserve(x, z, 40, 26); got++;
    const S = .8 + rnd() * .6, st = 0x4a4642;
    LM.add(BOX, mat(x, 0, z, 26 * S, 14 * S, 11 * S), st); LM.add(BOX, mat(x + 14 * S, 0, z, 6 * S, 30 * S, 6 * S), st);
    LM.add(new THREE.ConeGeometry(3.4 * S, 22 * S, 4).translate(0, 11 * S, 0).rotateY(Math.PI / 4), mat(x + 14 * S, 30 * S, z, 1, 1, 1), 0x2f3236);
  }
  // the viaduct: a sooty brick arcade, one dark arch per 9 m bay (a flat polygon in front of the face), a deck and a parapet. Deck and parapet carry mode 3 (no snow: sooty ballast).
  { const brick = 0x5a463c, V = { fog: .6 }, Vd = { fog: .6, mode: 3 };
    const arch = new THREE.BufferGeometry(), ap = [], an = [];
    for (let k = 0; k < 6; k++) { const a0 = k / 6 * Math.PI, a1 = (k + 1) / 6 * Math.PI; ap.push(0, 0, 0, Math.cos(a0) * 3.4, Math.sin(a0) * 8.2, 0, Math.cos(a1) * 3.4, Math.sin(a1) * 8.2, 0); an.push(0, 0, 1, 0, 0, 1, 0, 0, 1); }
    arch.setAttribute('position', new THREE.Float32BufferAttribute(ap, 3)); arch.setAttribute('normal', new THREE.Float32BufferAttribute(an, 3));
    const face = new THREE.PlaneGeometry(9, 11.6).translate(0, 5.8, 0);
    for (const b of VIA.bays) {
      const lit = rnd3() < .08;
      for (const sd of [-1, 1]) {
        const ox = -b.uz * 4 * sd, oz = b.ux * 4 * sd, o2 = sd > 0 ? 0 : Math.PI;
        LM.add(face, mat(b.x + ox, 0, b.z + oz, 1, 1, 1, b.yaw + o2), brick, V);
        LM.add(arch, mat(b.x + ox * 1.06, 0, b.z + oz * 1.06, 1, 1, 1, b.yaw + o2), lit && sd > 0 ? 0xc07a30 : 0x050505, lit && sd > 0 ? { fog: .7, em: .5 } : V);
        LM.add(BOX, mat(b.x - b.uz * 3.75 * sd, 11.6, b.z + b.ux * 3.75 * sd, 9.1, .8, .4, b.yaw), 0x3a3230, Vd);
      }
      LM.add(BOX, mat(b.x, 10, b.z, 9.1, 1.6, 8, b.yaw), 0x3a2e28, Vd);
    }
  }
  // the lit train (x = the direction of travel, origin = the middle of the engine): a tank-less 4-4-0 style engine (boiler with bands, smokebox, chimney with a flared cap, domes, cab with a roof and glowing windows,
  // tender with coal, three driving wheels a side with rods, buffer beam) and four carriages (roof + clerestory, underframe, bogies, doors, a strip of six lit panes a side). Seen from about 12 m in the opening's train pass.
  const TRAIN = new Merge();
  { const bl = 0x2a2624, bl2 = 0x1c1a18, br = 0x7a5e2c, cr = 0x4a2a26, V = { fog: .3 };
    const matR = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => { _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); return _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)).clone(); };
    const axisX = (x, y, z, r, len, hex, o) => TRAIN.add(CYL(14), matR(x, y, z, r, len, r, 0, 0, -Math.PI / 2), hex, o);   // cylinder along the travel axis, base at x
    const wheel = (x, y, z, r, th, seg, hex) => TRAIN.add(CYL(seg), matR(x, y, z, r, th, r, Math.PI / 2), hex, V);   // axis along z, from z to z + th
    TRAIN.add(BOX, mat(-0.2, 12.3, 0, 12.0, .35, 2.5), bl2, V);                                   // frame / footplate
    axisX(-1.4, 13.8, 0, 1.05, 6.4, bl, V); axisX(4.2, 13.8, 0, 1.12, 1.0, bl2, V);                // boiler, smokebox
    for (const bx of [-0.6, 1.2, 3.0]) axisX(bx, 13.8, 0, 1.09, .14, br, V);                       // brass bands
    TRAIN.add(CYL(8), mat(4.4, 14.8, 0, .27, 1.3, .27), bl2, V); TRAIN.add(CYL(8), mat(4.4, 15.95, 0, .44, .22, .44), bl2, V);   // chimney + flared cap
    TRAIN.add(CYL(10), mat(1.6, 14.7, 0, .55, .55, .55), br, V); TRAIN.add(CYL(10), mat(1.6, 15.2, 0, .38, .2, .38), bl2, V); TRAIN.add(CYL(8), mat(3.0, 14.7, 0, .34, .4, .34), bl, V);   // domes
    TRAIN.add(CYL(6), mat(0, 14.7, 0, .12, .5, .12), br, V);                                       // whistle
    TRAIN.add(BOX, mat(-3.9, 12.65, 0, 3.6, 2.9, 2.6), bl, V); TRAIN.add(BOX, mat(-3.9, 15.55, 0, 4.2, .18, 3.0), bl2, V);   // cab + roof
    for (const sd of [-1, 1]) { TRAIN.add(BOX, mat(-3.3, 13.9, sd * 1.31, .9, .8, .1), 0xffb860, { fog: .3, em: 3.2 }); TRAIN.add(BOX, mat(-4.6, 13.9, sd * 1.31, .9, .8, .1), 0xffb860, { fog: .3, em: 3.2 }); }   // cab windows
    TRAIN.add(BOX, mat(-3.9, 12.0, 0, 2.0, .7, 2.9), 0xff7a20, { fog: .3, em: 2. });               // the firebox glow under the cab
    TRAIN.add(BOX, mat(-8.4, 12.5, 0, 4.6, 1.5, 2.5), bl, V); TRAIN.add(BOX, mat(-8.4, 14.0, 0, 4.0, .5, 2.1), 0x14120f, V);   // tender + coal
    for (const bx of [-0.8, 1.6, 4.0]) for (const sd of [-1, 1]) wheel(bx, 12.7, sd > 0 ? 1.22 : -1.36, .8, .14, 10, bl2);   // driving wheels
    for (const sd of [-1, 1]) TRAIN.add(BOX, mat(1.6, 12.6, sd * 1.46, 4.8, .12, .1), br, V);       // connecting rods
    for (const bx of [-7.4, -8.6, -9.8]) for (const sd of [-1, 1]) wheel(bx, 12.3, sd > 0 ? 1.12 : -1.26, .5, .14, 8, bl2);   // tender wheels
    TRAIN.add(BOX, mat(5.5, 12.35, 0, .3, .7, 2.7), 0x6a1c14, V);                                   // buffer beam
    for (const sd of [-1, 1]) axisX(5.6, 12.7, sd * .9, .16, .35, bl2, V);                           // buffers
    TRAIN.add(BOX, mat(5.1, 14.95, 0, .35, .7, .5), 0xfff0c0, { fog: 1, em: 1.4 });                // the headlamp
    for (let k = 0; k < 4; k++) { const cx = -15 - k * 10.3;
      TRAIN.add(BOX, mat(cx, 12.3, 0, 9.6, 3, 2.7), cr, V); TRAIN.add(BOX, mat(cx, 15.3, 0, 9.8, .22, 2.9), 0x2e2c2a, V); TRAIN.add(BOX, mat(cx, 15.5, 0, 8.8, .3, 1.5), 0x34322f, V);
      TRAIN.add(BOX, mat(cx, 11.85, 0, 8.6, .5, 2.0), bl2, V);
      for (const sd of [-1, 1]) {
        TRAIN.add(BOX, mat(cx, 13.4, sd * 1.36, 8.2, 1.1, .12), 0xffc070, { fog: .3, em: 4.0, mode: 7 });   // one strip of six panes a side (mode 7)
        for (const ex of [-4.5, 4.5]) TRAIN.add(BOX, mat(cx + ex, 12.5, sd * 1.37, .9, 2.3, .06), 0x24201e, V);   // doors
      }
      for (const bx of [-3.3, 3.3]) for (const ax of [-0.9, 0.9]) for (const sd of [-1, 1]) wheel(cx + bx + ax, 12.0, sd > 0 ? 0.95 : -1.05, .45, .1, 8, bl2);   // bogies
      if (k < 3) TRAIN.add(BOX, mat(cx - 5.15, 12.6, 0, .7, .3, .3), bl2, V);
    }
    TRAIN.add(BOX, mat(-12.4, 12.6, 0, 1.6, .3, .3), bl2, V);                                       // tender -> first carriage
    TRAIN.add(BOX, mat(-51.1, 12.6, 0, .5, .7, .7), 0xff3a20, { fog: .8, em: 1.2 });              // the red tail lamp
  }
  // the trains' own warm points ride with them (LAMP_VS, aSpan < 0): firebox, cab, headlamp, four carriage glows and the tail lamp, two trains, each seen at any range
  for (const t2 of [0, 1]) {
    const tl = (lx, ly, sz, r, g, b) => { lampPos.push(lx, ly, 0); lampSize.push(sz); lampCol.push(r, g, b); lampV.push(t2, 0, 0); lampSpan.push(-1); };
    tl(-3.9, 12.4, 4, 3.2, 1.4, .4); tl(-3.9, 14.0, 2.2, 2.4, 1.5, .6); tl(5.3, 14.9, 2.6, 2.6, 2.3, 1.5);
    for (let k = 0; k < 4; k++) tl(-15 - k * 10.3, 13.5, 2.6, 2.4, 1.5, .6);
    tl(-51.1, 12.8, 2.2, 3, .5, .3);
  }
  // chimney masts of the London Docks (SSE): more rigging behind the warehouses
  for (let i = 0; i < 12; i++) { const bx = 40 + rnd2() * 260, bz = 420 + rnd2() * 80, mh = 22 + rnd2() * 12; if (inEx(bx, bz)) continue; LM.add(CYL(5), mat(bx, 0, bz, .35, mh, .35), 0x2a2622, { fog: .7 }); LM.add(BOX, mat(bx, mh * .7, bz, .3, .3, 9), 0x2a2622, { fog: .7 }); }
  // the skyline strip: an inward-facing ring of low roofs at 980 m round the town (and an arc at 1600 m behind St Paul's), so the horizon is one jagged line with window specks, never open ground
  const SKY = { N: new Merge(), E: new Merge(), S: new Merge(), W: new Merge() };
  { const nrm = new THREE.Vector3(), cr = new THREE.Vector3(), a_ = new THREE.Vector3(), b_ = new THREE.Vector3(), cc = new THREE.Color(0x2a211d);
    const quad = (M, p0, p1, p2, p3, n, mode, col) => {   // p0..p3 in order; flipped if the winding faces away from n
      a_.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]); b_.set(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]); cr.crossVectors(a_, b_);
      const o = cr.dot(nrm.set(n[0], n[1], n[2])) > 0 ? [p0, p1, p2, p0, p2, p3] : [p0, p2, p1, p0, p3, p2];
      for (const v of o) { M.p.push(v[0], v[1], v[2]); M.n.push(n[0], n[1], n[2]); M.c.push(col.r, col.g, col.b); M.l.push(.8, 0, mode); } M.tris += 2;
    };
    const ring = (R, a0, a1) => {
      const da = 6 / R; let k = 0;
      for (let a = a0; a < a1; a += da, k++) {
        const am = a + da / 2, M = SKY['NESW'[Math.floor((((Math.atan2(Math.cos(am), -Math.sin(am)) * 180 / Math.PI) + 360 + 45) % 360) / 90) % 4]], ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(a + da), sb = Math.sin(a + da), top = GY + 8 + rnd3() * 8;
        const P = (r, ang, y) => [C0.x + Math.cos(ang) * r, y, C0.z + Math.sin(ang) * r], n = [-Math.cos(am), 0, -Math.sin(am)];
        quad(M, P(R, a, GY), P(R, a + da, GY), P(R, a + da, top), P(R, a, top), n, 4, cc);
        quad(M, P(R, a, top), P(R, a + da, top), P(R + 3, a + da, top), P(R + 3, a, top), [0, 1, 0], 0, cc);
        if (k % 4 === 0) { const w = 1.5 / R, a2 = a + da / 2 - w / 2; quad(M, P(R, a2, top), P(R, a2 + w, top), P(R, a2 + w, top + 1.5), P(R, a2, top + 1.5), n, 4, cc); quad(M, P(R, a2, top + 1.5), P(R, a2 + w, top + 1.5), P(R + 1.2, a2 + w, top + 1.5), P(R + 1.2, a2, top + 1.5), [0, 1, 0], 0, cc); }
      }
    };
    ring(980, 0, TAU);
    ring(1600, 2.5, 3.32);   // (St Paul's lies at C0-relative angle 2.91 rad)
  }
  stats.markTris = LM.tris; stats.streets = streets.length; stats.streetKm = streets.reduce((a, s2) => a + s2.pts.length * 6, 0) / 1000;

  // ---- ground mask canvas
  const cv = document.createElement('canvas'); cv.width = cv.height = MAP_PX; const cx = cv.getContext('2d');
  { const px = (x) => (x - GO.x) / MAP_SPAN * MAP_PX, pz = (z) => (z - GO.z) / MAP_SPAN * MAP_PX, k = MAP_PX / MAP_SPAN;
    cx.fillStyle = '#000'; cx.fillRect(0, 0, MAP_PX, MAP_PX); cx.globalCompositeOperation = 'lighter'; cx.lineCap = 'round'; cx.lineJoin = 'round';
    cx.fillStyle = 'rgb(110,0,0)';   // back yards: trodden, sooty ground instead of clean snow between the rows (R5: darker; the ground shader reads r < .7 as a yard)
    for (const [x, z, L, D, yaw] of yards) { cx.save(); cx.translate(px(x), pz(z)); cx.rotate(-yaw); cx.fillRect(-L / 2 * k, -D / 2 * k, L * k, D * k); cx.restore(); }
    cx.strokeStyle = '#f00'; for (const st of streets) { cx.lineWidth = Math.max(1.4, st.w * k * .85); cx.beginPath(); st.pts.forEach((p, i) => i ? cx.lineTo(px(p[0]), pz(p[1])) : cx.moveTo(px(p[0]), pz(p[1]))); cx.stroke(); }
    cx.fillStyle = '#00f'; cx.beginPath(); for (let x = GO.x; x <= GO.x + MAP_SPAN; x += 10) cx.lineTo(px(x), pz(riverZ(x) - riverHW(x))); for (let x = GO.x + MAP_SPAN; x >= GO.x; x -= 10) cx.lineTo(px(x), pz(riverZ(x) + riverHW(x))); cx.closePath(); cx.fill();
    for (let i = 0; i < lampPos.length; i += 3) { if (lampPos[i + 1] > 6 || lampSize[i / 3] > 10 || lampV[i] !== 0 || lampV[i + 2] !== 0) continue; const x = px(lampPos[i]), y = pz(lampPos[i + 2]), r = (Math.hypot(lampPos[i] - ROOF_EYE.x, lampPos[i + 2] - ROOF_EYE.z) < 160 ? 8 : 6) * k + 1.2;   // R5: wider pools near the ridge
 const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(0,255,0,.55)'); g.addColorStop(1, 'rgba(0,255,0,0)'); cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2); }
  }
  const mapTex = new THREE.CanvasTexture(cv); mapTex.flipY = false; mapTex.colorSpace = THREE.NoColorSpace; mapTex.wrapS = mapTex.wrapT = THREE.ClampToEdgeWrapping; mapTex.anisotropy = 4; mapTex.generateMipmaps = true; mapTex.minFilter = THREE.LinearMipmapLinearFilter;

  // ---- uniforms (shared by every material)
  const U = {
    uFog0: { value: new THREE.Vector3(.0062, .0088, .0215) }, uWarm: { value: new THREE.Vector3(.0068, .0036, .0012) },
    uMoonDir: { value: new THREE.Vector3(22, 30, -20).normalize() }, uMoonE: { value: new THREE.Vector3() }, uHemiS: { value: new THREE.Vector3() }, uHemiG: { value: new THREE.Vector3() },
    uRho: { value: 0.012 }, uH: { value: 7 }, uRhoTop: { value: 0.0013 }, uFar0: { value: 600 }, uFar1: { value: 1500 }, uFogK: { value: 1 }, uTime: { value: 0 }, uPx: { value: 450 }, uComp: { value: 1 }, uInv: { value: 0.0024 }, uDith: { value: 1 }, uBounce: { value: 0.9 }, uTrainP: { value: new THREE.Vector3(0, -99, 0) }, uTrainP2: { value: new THREE.Vector3(0, -99, 0) }, uTrainD: { value: new THREE.Vector3(1, 0, 0) }, uTrainD2: { value: new THREE.Vector3(1, 0, 0) }, uTr1P: { value: new THREE.Vector3(0, -99, 0) }, uTr1D: { value: new THREE.Vector3(1, 0, 0) }, uTr2P: { value: new THREE.Vector3(0, -99, 0) }, uTr2D: { value: new THREE.Vector3(1, 0, 0) },
  };
  // RawShaderMaterial (GLSL ES 3.00): no light / shadow / fog parameters in the program key, so each of these is exactly one program at every quality level
  const PRE_V = 'precision highp float;\nprecision highp int;\nuniform mat4 modelMatrix;\nuniform mat4 viewMatrix;\nuniform mat4 projectionMatrix;\nuniform vec3 cameraPosition;\nin vec3 position;\nin vec3 normal;\n';
  const PRE_F = 'precision highp float;\nprecision highp int;\nuniform mat4 viewMatrix;\nuniform vec3 cameraPosition;\nlayout(location = 0) out highp vec4 fragColor;\n';
  const sm = (vs, fs, extra = {}, o = {}) => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: PRE_V + (o.inst ? 'in mat4 instanceMatrix;\n' : '') + vs.replace(/\battribute /g, 'in ').replace(/\bvarying /g, 'out '),
    fragmentShader: PRE_F + fs.replace(/\bvarying /g, 'in ').replace(/gl_FragColor/g, 'fragColor').replace(/texture2D\(/g, 'texture('),
    uniforms: { ...U, ...extra }, ...Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'inst')),
  });
  const houseMat = sm(HOUSE_VS, HOUSE_FS, {}, { inst: true }), landMat = sm(LAND_VS, LAND_FS, { uFogK: { value: .42 } });
  const groundMat = sm(GROUND_VS, GROUND_FS, { uMap: { value: mapTex }, uO: { value: new THREE.Vector3(GO.x, GO.z, MAP_SPAN) } });
  const domeMat = sm(DOME_VS, DOME_FS, {}, { side: THREE.BackSide, depthWrite: false, depthTest: false });
  const lampMat = sm(LAMP_VS, LAMP_FS, {}, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const smokeMat = sm(SMOKE_VS, SMOKE_FS, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
  for (const m of [houseMat, landMat, groundMat, domeMat, lampMat, smokeMat]) m.userData.roofSnow = true;   // (not a Lambert material: roofsnow.js would skip it anyway)

  const finish = (o, name, order) => { o.name = name; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.matrixAutoUpdate = false; o.updateMatrix(); if (order !== undefined) o.renderOrder = order; group.add(o); stats.calls++; return o; };

  // ground
  const gg = new THREE.PlaneGeometry(4400, 4400).rotateX(-Math.PI / 2);
  const ground = finish(new THREE.Mesh(gg, groundMat), 'csGround', -5); ground.position.set(C0.x, GY, C0.z); ground.matrixAutoUpdate = true;
  // sky dome (follows the camera)
  const dome = finish(new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), domeMat), 'csDome', -11); dome.matrixAutoUpdate = true;
  // houses
  // Each band is split into 8 azimuth wedges around the ridge (45 deg each, 0 = N): every wedge is its own frustum-culled InstancedMesh, so a view only pays for the part of the town it faces.
  // Geometry attributes are shared; only the instanced attributes differ per mesh.
  const wedges = { Near: [], Cot: [], Mid: [], Far: [], Ext: [] }, marksMeshes = [];
  const mkInst = (list, geos, band, geosO) => {
    const rings = band === 'Near' || band === 'Cot' || band === 'Ext' ? 2 : 1;   // B3: the near and cottage wedges split at 90 m from the ridge, so a wedge's bounding sphere is no longer half the town
    const buckets = Array.from({ length: 16 * rings }, () => []);
    for (const h of list) if (!h.dead) buckets[wedgeOf(h.x, h.z) + (h.hip > 0 ? 8 : 0) + 16 * (rings > 1 && Math.hypot(h.x - ROOF_EYE.x, h.z - ROOF_EYE.z) > 90 ? 1 : 0)].push(h);
    buckets.forEach((lst, wk) => {
      if (!lst.length) return;
      const wi = wk & 15, ring = wk >> 4, w = wi & 7, geo = (ring && geosO ? geosO : geos)[wi >> 3];
      const g = new THREE.BufferGeometry(); for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]);
      const im = new THREE.InstancedMesh(g, houseMat, lst.length), inst = new Float32Array(lst.length * 4), col = new Float32Array(lst.length * 3), shp = new Float32Array(lst.length * 4), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      lst.forEach((h, i) => { e.set(0, h.yaw, 0); q.setFromEuler(e); m4.compose(_p.set(h.x, h.y ?? GY, h.z), q, _s.set(h.L, h.h, h.D)); im.setMatrixAt(i, m4); inst.set([h.hs, h.lit, h.snow, h.shop || 0], i * 4); col.set([h.r, h.g, h.b], i * 3); shp.set([h.ty || 0, h.hip || 0, h.par || 0, h.rm || 0], i * 4); });
      g.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3)); g.setAttribute('aShape', new THREE.InstancedBufferAttribute(shp, 4));
      im.instanceMatrix.needsUpdate = true; finish(im, 'cs' + band + w + (ring ? 'o' : ''));
      im.frustumCulled = true; im.computeBoundingSphere(); im.boundingSphere.radius += 14;   // (the roofs are morphed up in the vertex shader)
      wedges[band].push({ mesh: im, w, ring, tris: lst.length * g.attributes.position.count / 3 });
    });
  };
  const sN = [[-.29, 0, .15, .13, .22], [.25, 0, .15, .13, .18]], sM = [[-.36, 0, .035, .1, .22], [0, 0, .035, .1, .2], [.36, 0, .035, .1, .24]];
  const gNear = [houseGeometry(sN, true, false), houseGeometry(sN, true, true)], gMid = [houseGeometry(sM, false, false), houseGeometry(sM, false, true)], gFar = [houseGeometry([], false, false), houseGeometry([], false, true)];
  const sC = [[0, 0, .2, .16, .25]], gCot = [houseGeometry(sC, false, false), houseGeometry(sC, false, true)];
  const gNearO = [houseGeometry(sN, false, false), houseGeometry(sN, false, true)];   // S2: beyond 90 m the pot cards are a solid row anyway
  // ---- R6 B2: zones (60 m cells: courts / mixed / main road), neighbour variety, and the set-pieces of the opening carpet (new stream rnd6; the layout streams are untouched, the heights are rewritten after the layout)
  const rnd6 = mulberry(1896), zN = MAP_SPAN / 60, zoneTab = Float32Array.from({ length: zN * zN }, () => rnd6());
  const dEye6 = (x, z) => Math.hypot(x - ROOF_EYE.x, z - ROOF_EYE.z);
  const zoneOf = (x, z) => { const q = zoneTab[Math.max(0, Math.min(zN - 1, Math.floor((z - GO.z) / 60))) * zN + Math.max(0, Math.min(zN - 1, Math.floor((x - GO.x) / 60)))]; return q < .35 ? 0 : q < .8 ? 1 : 2; };
  for (const list of [near, mid, far]) for (const h of list) {
    const dr = dEye6(h.x, h.z), zn = zoneOf(h.x, h.z), q = (h.hs * 7.31) % 1; if (h.L >= 40 || h.ty === 4 && h.h > 12) continue;
    if (zn === 0 && dr > 150) { h.h = Math.max(6.4, h.h * .85); h.snow = Math.min(1, h.snow + .1); }
    else if (zn === 2 && h.maj && dr > 250) { h.h *= 1.25; if (h.ty < 3 && q < .3 && h.h > 8.5) { h.ty = 3; h.par = 0; h.hip = 0; } }
    else if (zn === 1 && list !== near && h.ty < 2 && dr > 150 && q > .9) { h.ty = 2; h.par = 1.1 / h.h; h.hip = 0; }   // a mid-ring terrace with an M-roof parapet
  }
  { let pn = 0, pd = 0; const lastOf = new Map();   // adjacent blocks of a row never share both height (+-1 m) and ridge yaw
    for (const h of allRecs) { const p = lastOf.get(h.rowId); if (p && Math.abs(h.h - p.h) < 1.2 && Math.abs(Math.sin(h.yaw - p.yaw)) < .17 && h.L < 40) h.h = Math.max(6.2, h.h + (dEye6(h.x, h.z) < 250 ? (h.h > 8 ? -1.6 : 1.4) : (h.hs > .5 ? 1.6 : -1.6)) ); lastOf.set(h.rowId, h); }
    lastOf.clear(); for (const h of allRecs) { const p = lastOf.get(h.rowId); if (p && dEye6(h.x, h.z) < 700) { pn++; if (Math.abs(h.h - p.h) >= 1 || Math.abs(Math.sin(h.yaw - p.yaw)) >= .17) pd++; } lastOf.set(h.rowId, h); }
    stats.nbrDiff = +(pd / Math.max(1, pn)).toFixed(3); }
  { const DISCX = new THREE.CylinderGeometry(1, 1, 1, 12).rotateZ(Math.PI / 2), DISCZ = new THREE.CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2), CONE4 = new THREE.ConeGeometry(1, 1, 4).translate(0, .5, 0).rotateY(Math.PI / 4);
    const prism = (len, wid, ht) => { const sh = new THREE.Shape(); sh.moveTo(-wid / 2, 0); sh.lineTo(wid / 2, 0); sh.lineTo(0, ht); const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); return g; };   // ridge along z
    const lc = (hex, k = 1) => { const q = new THREE.Color(hex); return [q.r * k, q.g * k, q.b * k]; };
    const TY = ['chapel', 'school', 'warehouse', 'pub', 'lodging', 'market'], cnt = [4, 3, 7, 10, 3, 1], seq = []; TY.forEach((t, i) => { for (let k = 0; k < cnt[i]; k++) seq.push(t); });
    const placed = [], hosts = [...mid, ...far].filter((h) => h.side && !h.xg && h.L < 40), O = { fog: .9 };
    const DIM = { chapel: [22, 10, 12], school: [40, 14, 10.5], warehouse: [30, 14, 16], pub: [9, 9, 12], lodging: [28, 10, 13], market: [60, 30, 9] };
    let ok = 0;
    for (let i = 0; i < 28; i++) {
      const t = seq[(i * 11) % 28], [L0, D0, H0] = DIM[t], ang = TAU * ((i * .61803) % 1), rr = t === 'market' ? 345 : 150 + 550 * ((i * .7549 + .13) % 1), tx = C0.x + Math.cos(ang) * rr, tz = C0.z + Math.sin(ang) * rr;
      let best = null, bd = 1e9; for (const h of hosts) { if (h.dead) continue; const d = Math.hypot(h.x - tx, h.z - tz); if (d < bd && d < 70 && dEye6(h.x, h.z) > 140 && dEye6(h.x, h.z) < 720) { const yaw = t === 'chapel' ? h.yaw + Math.PI / 2 : h.yaw; if (!rectCells(h.x, h.z, L0 + 2, D0 + 2, yaw, (ci) => resMask[ci] === 0, .2)) continue; if (placed.some((p) => Math.hypot(p.x - h.x, p.z - h.z) < 50)) continue; if ([...near, ...cot].some((o) => { const dx = o.x - h.x, dz = o.z - h.z; return dx * dx + dz * dz < (L0 / 2 + 8) ** 2 && Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < L0 / 2 + 2 && Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)) < D0 / 2 + 2; })) continue; bd = d; best = h; } }
      if (!best) continue; const h = best, yaw = t === 'chapel' ? h.yaw + Math.PI / 2 : h.yaw, sd = h.side; placed.push(h);
      for (const o of [...mid, ...far]) { if (o === h || o.dead) continue; const dx = o.x - h.x, dz = o.z - h.z; if (Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < L0 / 2 + 1 && Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)) < D0 / 2 + 1) o.dead = true; }
      h.dead = true; rectMark(h.x, h.z, L0, D0, yaw);
      const col = { chapel: 0x8a8070, school: 0x7a3b2a, warehouse: 0x4a3b32, pub: 0x6b4a34, lodging: 0x6e6050, market: 0x5a4636 }[t], cc = lc(col, .72);
      const P = { x: h.x, z: h.z, yaw, L: L0, D: D0, h: H0, r: cc[0], g: cc[1], b: cc[2], hs: rnd6(), lit: t === 'lodging' ? .5 : t === 'warehouse' ? .06 : t === 'school' ? .3 : .25, snow: .85, ty: 0, hip: 0, par: 0, shop: 0, rm: 1, set: t };
      if (t === 'chapel') P.rm = 1.4; if (t === 'school') P.rm = 1.1; if (t === 'market') { P.rm = .55; P.lit = .05; }
      if (t === 'warehouse') { P.ty = 4; P.par = .8 / H0; P.shop = 2 * -sd; } if (t === 'pub') { P.ty = 1; P.hip = .2; P.shop = -sd; }
      far.push(P); ok++;
      const lp = (lx, lz) => [h.x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, h.z - Math.sin(yaw) * lx + Math.cos(yaw) * lz], fz = -sd, GY0 = GY;
      const box = (lx, lz, y, sx, sy, sz, hex, o, dy = 0) => { const [x, z] = lp(lx, lz); LM.add(BOX, mat(x, GY0 + y, z, sx, sy, sz, yaw + dy), hex, o || O); };
      if (t === 'chapel') { const fs = sd, ex = fs * (L0 / 2); const [bx, bz] = lp(fs * 9, 0);
        LM.add(BOX, mat(bx, GY0 + 16.2, bz, 1.5, 3, 1.5, yaw), 0x6a665e, O); LM.add(CONE4, mat(bx, GY0 + 19.2, bz, 1.5, 3, 1.5, yaw), 0x3a3c42, O);
        const [wx, wz] = lp(ex + fs * .1, 0); LM.add(DISCX, mat(wx, GY0 + 9, wz, .3, 1.2, 1.2, yaw), 0xffc070, { fog: .5, em: 1.2 }); addLamp(wx, GY0 + 9, wz, 3, 2.4, 1.4, .6); }
      else if (t === 'school') { for (const gx of [-8, 8]) { const [gx2, gz2] = lp(gx, fz * (D0 / 2 + 1.2)); LM.add(BOX, mat(gx2, GY0, gz2, 9, 11.5, 2.4, yaw), lc(col, 1) ? 0x7a3b2a : col, O); LM.add(prism(2.6, 9.4, 4.4), mat(gx2, GY0 + 11.5, gz2, 1, 1, 1, yaw), 0x35373d, O); }
        const [tx2, tz2] = lp(0, fz * (D0 / 2 - 1.5)); LM.add(BOX, mat(tx2, GY0, tz2, 4, 22, 4, yaw), 0x6a3226, O); LM.add(CONE4, mat(tx2, GY0 + 22, tz2, 4.4, 4, 4.4, yaw), 0x35373d, O);
        const [cx2, cz2] = lp(0, fz * (D0 / 2 + .1)); LM.add(DISCZ, mat(cx2, GY0 + 17, cz2, 1.2, 1.2, .3, yaw), 0xffd9a0, { fog: .5, em: .9 }); addLamp(cx2, GY0 + 17, cz2, 3, 2.4, 1.5, .6); }
      else if (t === 'warehouse') { box(-6, fz * (D0 / 2 + 1.1), H0 - 2, .4, .4, 2.4, 0x2a2420); box(-6, fz * (D0 / 2 + .2), 1, .5, H0 - 1, .4, 0x050505, O); box(8, fz * (D0 / 2 + .06), 0, 2.4, 3, .2, 0xffb060, { fog: .6, em: 1.4 }); }
      else if (t === 'pub') { const cx = L0 / 2 * (rnd6() < .5 ? -1 : 1), [qx, qz] = lp(cx, fz * D0 / 2); LM.add(BOX, mat(qx, GY0, qz, 2.6, 12, .5, yaw + Math.PI / 4), 0x8a6a50, O);
        const [sx, sz] = lp(0, fz * (D0 / 2 + .25)); LM.add(BOX, mat(sx, GY0 + 3.4, sz, 3.4, .9, .4, yaw), 0xffc070, { fog: .5, em: 1.6 }); addLamp(sx, GY0 + 3.8, sz, 3.2, 2.4, 1.4, .6); box(-cx * .5, 0, 12, 1, 7, 1, 0x3a2e28); }
      else if (t === 'lodging') { const [sx, sz] = lp(0, fz * (D0 / 2 + .2)); LM.add(BOX, mat(sx, GY0 + 9.5, sz, 8, 2, .3, yaw), 0xb0a890, { fog: .6, em: .1 }); }
      else if (t === 'market') { const [sx, sz] = lp(0, 0); LM.add(BOX, mat(sx, GY0 + 9.6, sz, 56, .9, 2.4, yaw), 0xffd9a0, { fog: .6, em: .35 }); for (let k = -6; k <= 6; k++) { const [gx, gz] = lp(k * 4.4, 0); LM.add(BOX, mat(gx, GY0 + 9.6, gz, .25, 1.0, 2.6, yaw), 0x2a2c30, O); } }
    }
    stats.setPieces = { placed: ok, by: placed.length ? seq.reduce((a, t) => a, null) : null };
    stats.setPieceTypes = [...new Set(far.filter((f) => f.set).map((f) => f.set))].length; stats.setPieceN = far.filter((f) => f.set).length; }
  // ---- R4 C1 / C2: the back-yard layer. One more instanced band ('Ext': lean-to outriggers, bays, dormers, yard walls, privies, sheds; one 22-triangle box, houseMat, no new program) and the life props
  // (washing, carts, barrels, cisterns, ladders, figures, lanterns) merged into the landmark meshes. All of it comes from a new stream (rnd4) and is placed after every landmark, so the layout is untouched.
  const rnd4 = mulberry(1891), extL = [], eyeD = (x, z) => Math.hypot(x - ROOF_EYE.x, z - ROOF_EYE.z);
  const wedgeS = (x, z) => { const k = wedgeOf(x, z); return k >= 3 && k <= 5; };
  const loc = (h, lx, lz, yaw = h.yaw) => [h.x + Math.cos(h.yaw) * lx + Math.sin(h.yaw) * lz, h.z - Math.sin(h.yaw) * lx + Math.cos(h.yaw) * lz];   // house-local (x along, z across) -> world
  const addExt = (x, z, L, D, hh, yaw, o = {}) => { const e = { x, z, yaw, L, h: hh, D, r: o.r ?? .13, g: o.g ?? .095, b: o.b ?? .075, hs: rnd4(), lit: o.lit ?? .06, snow: .55 + rnd4() * .4, ty: o.ty ?? 5, hip: 0, par: o.par ?? 0, shop: o.shop ?? 0, rm: 1 }; extL.push(e); return e; };
  const washAt = [], cn = { out: 0, bay: 0, dorm: 0, wall: 0, priv: 0 };
  const cands = [...near.filter((h) => !h.xg && !h.shop && h.side), ...cot].filter((h) => { const d = eyeD(h.x, h.z); return d > 25 && d < 170; });
  // 1. outriggers: the back face, against one party wall, one or two storeys, a lean-to roof
  for (const h of cands) {
    if (cn.out >= 300) break; if (rnd4() >= (wedgeS(h.x, h.z) ? .9 : .6)) continue;
    const side = h.side || (rnd4() < .5 ? 1 : -1), w = Math.max(2.2, .4 * h.L), two = h.h > 8.5 && rnd4() < .4, hh = two ? 6.4 : 3.4, sx = rnd4() < .5 ? -1 : 1;
    for (const od of [4 + rnd4() * .5, 3.2, 2.5, 1.7]) {
      const [x, z] = loc(h, sx * (h.L / 2 - w / 2), side * (h.D / 2 + od / 2 - .1)), yaw = h.yaw + (side > 0 ? 0 : Math.PI);
      if (od > 2 && !rectFree(x, z, w, od, h.yaw)) continue;
      if (od > 2) rectMark(x, z, w, od, h.yaw); h.hasOut = true; const e = addExt(x, z, w, od, hh, yaw, { r: h.r * .9, g: h.g * .9, b: h.b * .9 }); cn.out++;
      if (rnd4() < .25) washAt.push({ x, z, yaw: h.yaw, side, sx, od, w, hh }); break;
    }
  }
  // 2. bays on the street front of the main roads
  for (const h of near) { if (cn.bay >= 110) break; if (!h.maj || h.xg || h.shop || !h.side || eyeD(h.x, h.z) < 25 || eyeD(h.x, h.z) > 170 || rnd4() >= .35) continue;
    const [x, z] = loc(h, (rnd4() - .5) * (h.L - 3), -h.side * (h.D / 2 + .3)); addExt(x, z, 2.4, .8, rnd4() < .5 ? 3.2 : 6.3, h.yaw, { ty: 4, par: .15 / 3.2, lit: h.lit * 1.2, r: h.r, g: h.g, b: h.b }); cn.bay++; }
  // 3. dormer rows on mansards and one in five pitched near roofs: small gabled boxes on the front slope
  for (const h of near) { if (cn.dorm >= 150) break; if (h.xg || !h.side || (h.ty !== 3 && !(h.ty === 0 && rnd4() < .2)) || eyeD(h.x, h.z) < 25 || eyeD(h.x, h.z) > 170) continue;
    const nd = 2 + Math.floor(rnd4() * 2.99), yb = GY + h.h * (1 + (h.ty === 3 ? 1.85 : .42 * .72 * (h.rm || 1)) * RF) - .3;
    for (let i = 0; i < nd && cn.dorm < 150; i++) { const [x, z] = loc(h, ((i + .5) / nd - .5) * h.L * .8, -h.side * h.D * .15); if (eyeD(h.x, h.z) > 120) { rnd4(); rnd4(); cn.dorm++; continue; }   // R5: beyond 120 m a dormer is a speck (same draws, no instance)
      const e = addExt(x, z, 1.6, 1.3, 1.4, h.yaw + Math.PI / 2, { ty: 0, lit: Math.min(.9, h.lit * 1.5 + .1), r: .05, g: .05, b: .06 }); e.y = yb; e.dormer = true; cn.dorm++; } }
  // 5. narrower courts: a second cottage pass at a two-cell step
  { let n = 0;
    for (let j = 0; j < GN && n < 90; j += 2) { const zz = GO.z + (j + .5) * CELL; if (Math.abs(zz - ROOF_EYE.z) > 175) continue;
      for (let i = 0; i < GN && n < 90; i += 2) {
        const x = GO.x + (i + .5) * CELL, z = zz, dc = eyeD(x, z); if (dc < 40 || dc > 170 || occ[j * GN + i] || rnd4() < .45) continue;
        const o = patches[owner(x, z)], yaw = o.rot + (rnd4() < .5 ? 0 : Math.PI / 2), L = 5 + rnd4() * 1.6, D = 3.8 + rnd4() * 1.2;
        if (!rectFree(x, z, L + .8, D + .8, yaw)) continue; rectMark(x, z, L + .8, D + .8, yaw); n++;
        const pc = palC[Math.floor(rnd4() * palC.length)], tint = .8 + rnd4() * .4, q = rnd4(), hh = 6.45, ty = q < .45 ? 0 : q < .8 ? 1 : 2;
        cot.push({ x, z, yaw, L, h: hh, D, r: pc.r * tint * .7, g: pc.g * tint * .7, b: pc.b * tint * .7, hs: rnd4(), lit: .08 + rnd4() * .16, snow: .7 + rnd4() * .3, ty, hip: ty === 1 ? .18 : 0, par: ty === 2 ? 1.1 / hh : 0, shop: 0 }); } }
    stats.cottages2 = n; }
  // 6. R6 F2: fill the open snow (probe: the SW apron and the op_approach plaza are cityscape ground outside every collider and unreachable from the street: not walkable). Terrace runs and cottages go into the free blocks, nearest the two focus areas first, using the 3-7 m ring of the built map too.
  { const FOC = [[-15, 42], [-60, -250], [-20, -285], [-120, -230], [-100, 60]], cells6 = [], capF = [40, 40, 40, 40, 40], fnF = [0, 0, 0, 0, 0];
    for (let j = 0; j < GN; j += 2) for (let i = 0; i < GN; i += 2) { const ci = j * GN + i; if (occ[ci] && !ringFree[ci]) continue; const x = GO.x + (i + .5) * CELL, z = GO.z + (j + .5) * CELL; let fd = 1e9; for (const [fx, fz] of FOC) fd = Math.min(fd, Math.hypot(x - fx, z - fz)); if (fd < 130) cells6.push([fd, x, z, ci]); }
    cells6.sort((a, b) => a[0] - b[0]);
    const freeF = (x, z, L, D, yaw) => rectCells(x, z, L, D, yaw, (ci) => occ[ci] === 0 || ringFree[ci] === 1, .2);
    const markF = (x, z, L, D, yaw) => rectCells(x, z, L, D, yaw, (ci) => { occ[ci] = 1; ringFree[ci] = 0; }, -.6);
    let nf = 0, tf = 0;
    for (const [, x, z, ci] of cells6) { if (nf >= 150) break; if (occ[ci] && !ringFree[ci]) continue; const dEy = eyeD(x, z); if (dEy < 22) continue;
      const o = patches[owner(x, z)], yaw = o.rot + (rnd6() < .5 ? 0 : Math.PI / 2); let done = false;
      for (const [L, D] of [[23.2, 7.8], [17.4, 7.8], [11.6, 7.6], [5.8, 4.6]]) { if (!freeF(x, z, L + .8, D + .8, yaw)) continue; markF(x, z, L + .8, D + .8, yaw); done = true;
        const pc = palC[Math.floor(rnd6() * palC.length)], tint = .8 + rnd6() * .4, q = rnd6(), ty = q < .45 ? 0 : q < .8 ? 1 : 2, hh = (dEy < 70 ? 6.45 : 6.45 + rnd6() * 3) + 0;
        const rec = { x, z, yaw, L, h: hh, D, r: pc.r * tint * .7, g: pc.g * tint * .7, b: pc.b * tint * .7, hs: rnd6(), lit: .08 + rnd6() * .18, snow: .7 + rnd6() * .3, ty, hip: ty === 1 ? Math.min(.18, 6 / L) : 0, par: ty === 2 ? 1.1 / hh : 0, shop: 0, fill: true };
        if (L < 10) cot.push(rec); else mid.push(rec); nf++; tf += L < 10 ? 34 : 60; break; }
      if (!done) continue; }
    stats.fillN = nf; stats.fillTris = tf;
  }
  // 4. R5 Y1 / L1: the yard layer. Terrace-back cells (a rear wall and a party wall behind a row, a privy in the rear-wall corner), U-cells on free 2 x 2 blocks, a court terrace on the SW snow field, and the
  // lit life, every piece of it placed only where the ridge can see it (`seen`: a ray from the eye over the height grid of the houses). New stream rnd5 (placed after rnd4: the layout is untouched).
  const rnd5 = mulberry(1895), barrelAt = [], courtLamp = [], cells = [], pools = [], spills = [];
  const EYE_Y = 10.1, hgt = new Float32Array(GN * GN);
  for (const list of [near, cot, mid]) for (const h of list) { if (eyeD(h.x, h.z) > 300) continue; const top = GY + h.h * (1 + RF * (h.ty === 3 ? 1.6 : .7)); rectCells(h.x, h.z, h.L, h.D, h.yaw, (ci) => { if (top > hgt[ci]) hgt[ci] = top; }, 0); }
  const seen1 = (x, z, y, margin) => { const dx = x - ROOF_EYE.x, dz = z - ROOF_EYE.z, D = Math.hypot(dx, dz); const wv = wedgeOf(x, z); if (D < 10 || wv < 2 || wv > 6) return false; const n = Math.ceil(D / 2);   // the arcs of the roof views E .. W
    for (let k = 1; k < n; k++) { const t = k / n, ci = cellOf(ROOF_EYE.x + dx * t, ROOF_EYE.z + dz * t); if (ci >= 0 && hgt[ci] > EYE_Y + (y - EYE_Y) * t + margin) return false; } return true; };
  const seen = (x, z, y = 1, top = 1.2) => seen1(x, z, y, .1) || seen1(x, z, y + top, .1);   // the foot or the top of the thing is in line of sight
  const rows = near.filter((h) => !h.xg && h.side && eyeD(h.x, h.z) > 25 && eyeD(h.x, h.z) < 140).map((h) => [wedgeS(h.x, h.z) ? 0 : 1, rnd5(), h]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((a) => a[2]);
  for (const h of rows) {
    if (cn.wall >= 200) break; if (!h.hasOut && rnd5() >= .6) continue;
    const L = h.L, D = h.D, sd = h.side, wl = (lx, dz2) => loc(h, lx, sd * (D / 2 + dz2));
    let dd = 0; for (const d2 of h.hasOut ? [5.2, 4.6] : [5.2, 4.4, 3.6, 2.8]) { let ok2 = true; for (const f of [-.45, -.15, .15, .45]) { const [wx, wz] = wl(f * L, d2), ci = cellOf(wx, wz), [mx, mz] = wl(f * L, d2 - 1.2), cj = cellOf(mx, mz); if (ci < 0 || occ[ci] || cj < 0 || (occ[cj] && !h.hasOut)) { ok2 = false; break; } } if (ok2) { dd = d2; break; } }
    if (!dd) continue;
    const [wx, wz] = wl(0, dd), sx = rnd5() < .5 ? -1 : 1, [px, pz] = wl(sx * L / 2, dd / 2), [mx2, mz2] = wl(0, dd / 2 + .1);
    rectMark(wx, wz, L, .35, h.yaw); addExt(wx, wz, L, .35, 2.2, h.yaw, { ty: 4, par: .08, shop: 4, r: .09, g: .07, b: .06, lit: 0 });
    addExt(px, pz, dd, .35, 2.2, h.yaw + Math.PI / 2, { ty: 4, par: .08, shop: 4, r: .09, g: .07, b: .06, lit: 0 }); cn.wall++;
    cells.push({ x: mx2, z: mz2, L, D: dd, yaw: h.yaw, h, sx, sd });
    if (cn.priv < 110 && rnd5() < .5) { const [vx, vz] = loc(h, sx * (L / 2 - .175 - .2 - .65), sd * (D / 2 + dd - .175 - .2 - .65)); addExt(vx, vz, 1.3, 1.3, 2.2, h.yaw + (sd > 0 ? Math.PI : 0), { shop: 4, r: .10, g: .08, b: .06, lit: 0 }); cn.priv++; }
    if (rnd5() < .4) barrelAt.push(loc(h, -sx * (L / 2 - 1), sd * (D / 2 + dd - .8)));
  }
  { let nu = 0;   // U-cells: a 5 x 5 free block closed on three sides (the gap on a random side), no stand-alone wall pieces
    const i0 = Math.max(0, Math.floor((ROOF_EYE.x - 172 - GO.x) / CELL)), i1 = Math.min(GN - 2, Math.floor((ROOF_EYE.x + 172 - GO.x) / CELL)), j0 = Math.max(0, Math.floor((ROOF_EYE.z - 172 - GO.z) / CELL)), j1 = Math.min(GN - 2, Math.floor((ROOF_EYE.z + 172 - GO.z) / CELL));
    for (let j = j0; j <= j1 && nu < 40; j++) for (let i = i0; i <= i1 && nu < 40; i++) {
      const x = GO.x + (i + 1) * CELL, z = GO.z + (j + 1) * CELL, dc = eyeD(x, z); if (dc < 30 || dc > 150 || occ[j * GN + i] || occ[j * GN + i + 1] || occ[(j + 1) * GN + i] || occ[(j + 1) * GN + i + 1] || rnd5() >= .12 || !wedgeS(x, z)) continue;
      const o = patches[owner(x, z)], yaw = o.rot, c = Math.cos(yaw), s = Math.sin(yaw), g = Math.floor(rnd5() * 4);   // gap side: 0 +x, 1 -x, 2 +z, 3 -z (local)
      rectMark(x, z, 5.6, 5.6, yaw); nu++; cn.wall++;
      const W = (lx, lz, L2, ya) => addExt(x + c * lx + s * lz, z - s * lx + c * lz, L2, .35, 2.2, yaw + ya, { ty: 4, par: .08, shop: 4, r: .09, g: .07, b: .06, lit: 0 });
      if (g !== 3) W(0, -2.5, 5, 0); if (g !== 2) W(0, 2.5, 5, 0); if (g !== 1) W(-2.5, 0, 5, Math.PI / 2); if (g !== 0) W(2.5, 0, 5, Math.PI / 2);
      cells.push({ x, z, L: 5, D: 5, yaw }); if (rnd5() < .4 && courtLamp.length < 12) courtLamp.push([x, z]); if (rnd5() < .5) barrelAt.push([x, z]);
    } stats.uCells = nu; }
  { // the SW snow apron: a court terrace (two facing rows of six cottages round a 4 m court, a pump and a lamp) in the nearest free block of the south-west field, 40-110 m out
    let best = null;
    for (let j = 0; j < GN; j++) { const zz = GO.z + (j + .5) * CELL; if (Math.abs(zz - ROOF_EYE.z) > 175) continue;
      for (let i = 0; i < GN; i++) { const xx = GO.x + (i + .5) * CELL, dc = eyeD(xx, zz); if (dc < 35 || dc > 170 || wedgeOf(xx, zz) < 3 || wedgeOf(xx, zz) > 5 || occ[j * GN + i] || (best && dc >= best.d)) continue; if (rectFree(xx, zz, 36, 14, 0) && !inEx(xx, zz)) best = { x: xx, z: zz, d: dc }; } }
    if (best) { const { x, z } = best; rectMark(x, z, 36, 14, 0);
      for (const rowi of [0, 1]) for (let k = 0; k < 6; k++) { const pc = palC[Math.floor(rnd5() * palC.length)], tint = .8 + rnd5() * .4, q = rnd5(), ty = q < .45 ? 0 : q < .8 ? 1 : 2;
        cot.push({ x: x + (k - 2.5) * 5.9, z: z + (rowi ? 1 : -1) * (2 + 2.1), yaw: rowi ? Math.PI : 0, L: 5.5, h: 6.45, D: 4.2, r: pc.r * tint * .7, g: pc.g * tint * .7, b: pc.b * tint * .7, hs: rnd5(), lit: .1 + rnd5() * .18, snow: .7 + rnd5() * .3, ty, hip: ty === 1 ? .18 : 0, par: ty === 2 ? 1.1 / 6.45 : 0, shop: 0 }); }
      LM.add(CYL(6), mat(x, 0, z, .25, 1.3, .25), 0x2a2420, { fog: .8 }); addLamp(x + 2, 3.2, z, 1.8, 2.4, 1.3, .55); pools.push({ x: x + 2, z, r: 8 }); stats.swCourt = [Math.round(x), Math.round(z)]; } }
  stats.ext = extL.length; stats.extBy = cn; stats.cells = cells.length;
  // ---- L1: life that reads at 960 x 540 (every piece must be `seen`)
  { const wm = { fog: .8 }, strs = streets.filter((st) => st.pts.length > 6), P = {};
    const used = [], streetPt = (lo, hi, off, y, tries = 1500) => { for (let k = 0; k < tries; k++) { const st = strs[Math.floor(rnd5() * strs.length)], i = 1 + Math.floor(rnd5() * (st.pts.length - 3)), a = st.pts[i], b = st.pts[i + 1], d = eyeD(a[0], a[1]); if (d < lo || d > hi) continue; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, sd = rnd5() < .5 ? -1 : 1, o = (st.w / 2 - .6) * off * sd, x = a[0] - dz / l * o, z = a[1] + dx / l * o; if (!seen(x, z, y, 1.0) || used.some((u) => Math.hypot(u[0] - x, u[1] - z) < 6)) continue; used.push([x, z]); return { x, z, yaw: Math.atan2(-dz, dx), tx: dx / l, tz: dz / l }; } return null; };
    // washing: 10 lines in seen yards 25-75 m out, 5-7 m of cord, 5-6 sheets and shirts, turned square to the eye (+-25 deg)
    // R6 W2: washing that sags. A four-segment catenary cord (sag span/16), garments of three sizes hung from the cord's own height at their position (sheets, shirts, smalls; none with a neighbour of the same size), tones from a table, a darker hem on sheets, warm where a lamp is near.
    P.wash = [];
    const TONES = [[0xd8d2c4, .40], [0xb9b2a4, .65], [0x8f8a80, .85], [0xa89878, .95], [0x6f7f95, 1]], _mz = new THREE.Matrix4(), _qz = new THREE.Quaternion(), _ez = new THREE.Euler();
    const matZ = (x, y, z, sx, sy, sz, yaw, rz, rx = 0) => { _ez.set(rx, yaw, rz, 'YXZ'); _qz.setFromEuler(_ez); return _mz.compose(_p.set(x, y, z), _qz, _s.set(sx, sy, sz)).clone(); };
    const nearLamp = (x, z) => { for (let i = 0; i < lampPos.length; i += 3) if (lampPos[i + 1] < 5 && Math.abs(lampPos[i] - x) < 8 && Math.abs(lampPos[i + 2] - z) < 8 && Math.hypot(lampPos[i] - x, lampPos[i + 2] - z) < 8) return true; return false; };
    const hang = (x, z, yaw, sp, ns, cy) => { const ux = Math.cos(yaw), uz = -Math.sin(yaw), sag = sp / 16, yAt = (u) => cy - sag * 4 * u * (1 - u);
      for (let k = 0; k < 4; k++) { const u0 = k / 4, u1 = (k + 1) / 4, y0 = yAt(u0), y1 = yAt(u1), t = ((u0 + u1) / 2 - .5) * sp, ln = Math.hypot(sp / 4, y1 - y0); LM.add(BOX, matZ(x + ux * t, (y0 + y1) / 2, z + uz * t, ln, .07, .07, yaw, Math.atan2(y1 - y0, sp / 4)), 0x1a1714, wm); }
      let t = -sp / 2 + .4 + rnd5() * .6, nG = 0, lastK = -1, blue = 0; const maxG = Math.max(3, Math.round(4 * sp / 6));
      while (nG < maxG && t < sp / 2 - .4) { let kd = rnd5(); kd = kd < .2 ? 0 : kd < .65 ? 1 : 2; if (kd === lastK) kd = (kd + 1) % 3; lastK = kd;
        const w = kd === 0 ? 1.6 + rnd5() * .4 : kd === 1 ? .5 + rnd5() * .1 : .3, hh = (kd === 0 ? 1.2 : kd === 1 ? .75 : .4) * (.8 + .4 * rnd5()), u = (t + w / 2 + sp / 2) / sp, ycc = yAt(Math.min(1, u)), gx = x + ux * (t + w / 2), gz = z + uz * (t + w / 2);
        let q = rnd5(), tone = TONES.find(([, s2]) => q < s2)[0]; if (tone === 0x6f7f95 && blue++ > 0) tone = 0xd8d2c4; if (nearLamp(gx, gz)) tone = 0xe3cfa8;
        LM.add(BOX, mat(gx, ycc - hh, gz, w, hh, .05, yaw + (rnd5() - .5) * .35, kd === 0 ? .07 : 0), tone, wm);
        if (kd === 0) { const q2 = new THREE.Color(tone); LM.add(BOX, mat(gx, ycc - hh, gz, w, .08, .07, yaw), q2.multiplyScalar(.6).getHex(), wm); }
        nG++; t += w + .5 + 1.5 * rnd5(); }
      P.wash.push([x, cy - .5, z, sp]); };
    const wallBehind = (x, z, y) => { const dx = x - ROOF_EYE.x, dz = z - ROOF_EYE.z, D = Math.hypot(dx, dz); for (let t = D + 2; t < D + 15; t += 2) { const ci = cellOf(ROOF_EYE.x + dx / D * t, ROOF_EYE.z + dz / D * t); if (ci >= 0 && hgt[ci] > y + 1) return true; } return false; };
    for (const needWall of [true, false]) {
      { const cs = cells.filter((c2) => { const d = eyeD(c2.x, c2.z); return d > 25 && d < 150; }); for (let i = cs.length - 1; i > 0; i--) { const j = Math.floor(rnd5() * (i + 1)); [cs[i], cs[j]] = [cs[j], cs[i]]; }
        for (const c2 of cs) { if (P.wash.length >= (needWall ? 5 : 6)) break; if (P.wash.some((w) => Math.hypot(w[0] - c2.x, w[2] - c2.z) < 8) || !seen(c2.x, c2.z, 3.2, 1) || needWall && !wallBehind(c2.x, c2.z, 3.2)) continue; const dx = c2.x - ROOF_EYE.x, dz = c2.z - ROOF_EYE.z; hang(c2.x, c2.z, Math.atan2(-dx, -dz) + (rnd5() - .5) * .87, 6 + rnd5() * 3, 0, 3.2); } }
      for (let k = 0; k < 2500 && P.wash.length < 10; k++) {   // the rest hang across the narrow streets and courts, window to window (6-9 m), turned to the eye
        const st = strs[Math.floor(rnd5() * strs.length)]; if (st.major || st.w > 9.5) continue; const i = 1 + Math.floor(rnd5() * (st.pts.length - 3)), a = st.pts[i], b = st.pts[i + 1], d = eyeD(a[0], a[1]); if (d < 25 || d > 150) continue;
        const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; if (!seen(a[0], a[1], 5.2, 1) || P.wash.some((w) => Math.hypot(w[0] - a[0], w[2] - a[1]) < 8) || needWall && !wallBehind(a[0], a[1], 5.2)) continue;
        const ex = a[0] - ROOF_EYE.x, ez = a[1] - ROOF_EYE.z, cr = Math.abs((dx * ez - dz * ex) / (l * Math.hypot(ex, ez))); if (cr > .5) continue; hang(a[0], a[1], Math.atan2(-dz, dx) + Math.PI / 2, Math.min(9, Math.max(6, st.w * .95)), 0, 6.2); } }
    stats.washLines = P.wash.length;
    // lantern carts (10, scaled 1.4) on seen streets 30-100 m out
    P.cart = []; for (let k = 0; k < 10; k++) { const c = streetPt(30, 100, .75, 1.2); if (!c) continue;
      LM.add(BOX, mat(c.x, .9, c.z, 3.1, .7, 1.7, c.yaw), 0x2a2420, wm); for (const sd of [-1, 1]) LM.add(BOX, mat(c.x + Math.sin(c.yaw) * sd * .95, 0, c.z + Math.cos(c.yaw) * sd * .95, 1.7, 1.7, .1, c.yaw), 0x1c1816, wm);
      LM.add(BOX, mat(c.x + c.tx * 2.4, 1.2, c.z + c.tz * 2.4, 2.5, .08, 1.1, c.yaw), 0x2a2420, wm); addLamp(c.x, 2.3, c.z, 1.5, 2.2, 1.2, .5); pools.push({ x: c.x, z: c.z, r: 5 }); P.cart.push([c.x, 1.2, c.z]); }
    // figures: 8 standing with a lantern (1.35 x size), 8 walkers (the lantern bobs), all on seen streets 30-90 m out
    P.fig = [];
    P.walk = 0; for (let k = 0; k < 8; k++) { const c = streetPt(30, 90, .5, 1.3); if (!c) continue; addLamp(c.x, 1.4, c.z, 1.6, 2.4, 1.3, .5, c.tx * 1.1, c.tz * 1.1, 24); pools.push({ x: c.x, z: c.z, r: 4 }); P.walk++; }
    // open doorways (24): a lit door 0.9 x 1.9 m pushed 6 cm off a seen front, with its spill; shopfronts: a warm spill 4 m deep
    P.door = []; P.shop = [];
    for (const h of [...near].sort(() => rnd5() - .5)) { if (P.door.length >= 24 && P.shop.length >= 40) break; if (h.xg || !h.side) continue; const d = eyeD(h.x, h.z); if (d > 260) continue;
      const sd = h.side, sh = Math.abs(h.shop) === 1;
      if (sh && P.shop.length < 40) { const [sx2, sz2] = loc(h, 0, -sd * (h.D / 2 + 2)); if (seen(sx2, sz2, 1.2, 2)) { spills.push({ x: sx2, z: sz2, L: h.L * .9, D: 4, yaw: h.yaw, a: .62 }); P.shop.push([sx2, 1.5, sz2]); } }
      if (!sh && d < 150 && P.door.length < 24) { const lx = (rnd5() - .5) * (h.L - 2), [dx2, dz2] = loc(h, lx, -sd * (h.D / 2 + .06)), nx = -sd * Math.sin(h.yaw), nz = -sd * Math.cos(h.yaw), ex = ROOF_EYE.x - dx2, ez = ROOF_EYE.z - dz2;
        if ((nx * ex + nz * ez) / Math.hypot(ex, ez) > .3 && seen(dx2, dz2, .8, 1.2)) { LM.add(BOX, mat(dx2, GY, dz2, .9, 1.9, .05, h.yaw), 0xffb060, { fog: .4, em: 2.4 }); const [qx, qz] = loc(h, lx, -sd * (h.D / 2 + 1.5)); spills.push({ x: qx, z: qz, L: 2.5, D: 3, yaw: h.yaw, a: .5 }); P.door.push([dx2, 1, dz2]); } } }
    // R6 P2: people that read. 14 standing figures + 4 groups at doors and pubs (about 10 bodies): a tapered 6-sided coat, shoulders, a head, a hat brim (women: a shawl, no brim), 2.2 m tall, dark against the lit snow.
    // 70 % stand inside lamp, door or shop pools. Placed on the street, never in a window.
    { const COAT = new THREE.CylinderGeometry(.2, .32, 1.25, 6, 1).translate(0, .625, 0), BRIM = new THREE.CylinderGeometry(.17, .17, .03, 8, 1), tones = [0x1a1714, 0x211c18, 0x2c2620, 0x1e1a1c];
      const body = (x, z, yaw, lantern) => { const K = 1.3, tn = tones[Math.floor(rnd5() * 4)], wom = rnd5() < .35;
        LM.add(COAT, mat(x, GY, z, K, K, K, yaw), tn, wm); LM.add(BOX, mat(x, GY + 1.25 * K, z, .5 * K * (wom ? .85 : 1), .18 * K, .3 * K, yaw), tn, wm);
        if (wom) LM.add(BOX, mat(x, GY + 1.43 * K - .02, z, .42 * K, .1 * K, .34 * K, yaw), 0x2c2620, wm);
        LM.add(BOX, mat(x, GY + 1.43 * K, z, .2 * K, .24 * K, .2 * K, yaw), 0x2a2420, wm);
        if (!wom) LM.add(BRIM, mat(x, GY + 1.6 * K, z, K, K, K, yaw), tn, wm);
        if (lantern) addLamp(x + Math.sin(yaw) * .5, GY + 1.0, z + Math.cos(yaw) * .5, 1.5, 2.4, 1.3, .5); P.fig.push([x, 1, z]); };
      const sites = [];   // pool sites: gas lamp feet (the street edge, 1.6 m in), door spills, shop spills
      for (let i = 0; i < lampPos.length; i += 3) { if (Math.abs(lampPos[i + 1] - 3.7) > .01 || lampV[i] !== 0) continue; const d = eyeD(lampPos[i], lampPos[i + 2]); if (d < 30 || d > 140) continue; sites.push({ x: lampPos[i], z: lampPos[i + 2], k: 0 }); }
      for (const sp of spills) { const d = eyeD(sp.x, sp.z); if (d > 30 && d < 150) sites.push({ x: sp.x, z: sp.z, k: 1, yaw: sp.yaw }); }
      for (let i = sites.length - 1; i > 0; i--) { const j = Math.floor(rnd5() * (i + 1)); [sites[i], sites[j]] = [sites[j], sites[i]]; }
      let ng = 0, ns2 = 0; const lampS = sites.filter((s2) => s2.k === 0), doorS = sites.filter((s2) => s2.k === 1);
      for (const s2 of doorS) { if (ng >= 4) break; if (!seen(s2.x, s2.z, 1, 2)) continue; const n = 2 + (rnd5() < .4 ? 1 : 0), ya = s2.yaw + Math.PI / 2;   // a pair or trio 1 m apart facing each other across the line of the street
        for (let k = 0; k < n; k++) { const off = (k - (n - 1) / 2) * 1.0, x = s2.x + Math.cos(s2.yaw) * off, z = s2.z - Math.sin(s2.yaw) * off, face = k < n / 2 ? 1 : -1; body(x, z, Math.atan2(Math.cos(s2.yaw) * face * -1 * -1, -Math.sin(s2.yaw) * face), false); }
        pools.push({ x: s2.x, z: s2.z, r: 4 }); ng++; }
      for (const s2 of lampS) { if (ns2 >= 10) break; const dx = s2.x - ROOF_EYE.x, dz = s2.z - ROOF_EYE.z, l = Math.hypot(dx, dz); if (!seen(s2.x, s2.z, 1, 2.2)) continue; const x = s2.x - dz / l * 1.4 * (rnd5() < .5 ? 1 : -1), z = s2.z + dx / l * 1.4 * (rnd5() < .5 ? 1 : -1);
        if (P.fig.some((f) => Math.hypot(f[0] - x, f[2] - z) < 6)) continue; body(x, z, rnd5() * TAU, ns2 < 4); pools.push({ x: s2.x, z: s2.z, r: 5 }); ns2++; }
      for (let k = 0; k < 4; k++) { const c = streetPt(30, 100, .5, 1.1); if (!c) continue; body(c.x, c.z, rnd5() * TAU, true); pools.push({ x: c.x, z: c.z, r: 4.5 }); }
      stats.people = { singles: ns2 + 4, groups: ng, bodies: P.fig.length }; }
    // court lamps, barrels (seen only, 20 at most) and ten walking lanterns on the main roads, 150 to 400 m out
    for (const [x, z] of courtLamp) { addLamp(x, 3.2, z, 1.8, 2.4, 1.3, .55); pools.push({ x, z, r: 7 }); }
    let nb = 0; for (const [bx, bz] of barrelAt) { if (nb >= 20 || !seen(bx, bz, .5)) continue; LM.add(CYL(6), mat(bx, 0, bz, .35, .9, .35), 0x3a2e24, wm); nb++; }
    for (let k = 0; k < 40 && near.length && nb < 30; k++) { const h = near[Math.floor(rnd5() * near.length)], d = eyeD(h.x, h.z); if (d < 30 || d > 170 || h.ty === 0 || h.ty === 1 || !wedgeS(h.x, h.z)) continue; LM.add(BOX, mat(h.x, GY + h.h + .4, h.z, 1.6, 1.2, 1.2, h.yaw), 0x3a3834, wm); nb++; }
    stats.barrels = nb;
    let nl = 0; for (const h of near) { if (nl >= 10 || h.xg || !h.side || !wedgeS(h.x, h.z) || eyeD(h.x, h.z) < 25 || eyeD(h.x, h.z) > 170 || rnd5() >= .3) continue; const [x, z] = loc(h, (rnd5() - .5) * h.L * .6, h.side * (h.D / 2 + .3)); if (!seen(x, z, h.h * .6)) continue; const yw = h.yaw + (h.side > 0 ? 0 : Math.PI); for (const sd of [-.25, .25]) LM.add(BOX, mat(x + Math.cos(h.yaw) * sd, GY, z - Math.sin(h.yaw) * sd, .06, h.h + 1.2, .06, yw, h.side * .12), 0x3a2e24, wm); for (let r2 = 0; r2 < 4; r2++) LM.add(BOX, mat(x, GY + 1.2 + r2 * (h.h / 4), z, .5, .05, .05, yw), 0x3a2e24, wm); nl++; }
    let nt = 0; for (const h of near) { if (nt >= 6 || h.xg || !h.side || h.ty > 1 || !wedgeS(h.x, h.z) || eyeD(h.x, h.z) < 25 || eyeD(h.x, h.z) > 170 || rnd5() >= .2 || !seen(h.x, h.z, h.h)) continue; LM.add(BOX, mat(h.x, GY + h.h * (1 + .42 * RF * (h.rm || 1)) - .1, h.z + 0, h.L * .3, .08, h.D * .25, h.yaw), 0x1a1a1c, wm); nt++; }
    stats.ladders = nl; stats.tarps = nt; stats.courtLamps = courtLamp.length;
    let nr = 0; for (let k = 0; k < 120 && nr < 10; k++) { const st = streets.filter((s2) => s2.major)[Math.floor(rnd5() * 6)] || strs[0], i = 1 + Math.floor(rnd5() * (st.pts.length - 3)), a = st.pts[i], b = st.pts[i + 1], d = eyeD(a[0], a[1]); if (d < 150 || d > 400) continue; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, sp = 1.2 * (rnd5() < .5 ? -1 : 1); addLamp(a[0], 2.2, a[1], 1.4, 2.2, 1.2, .5, dx / l * sp, dz / l * sp, 40); nr++; }
    stats.walkers5 = nr; stats.life = { wash: P.wash.length, carts: P.cart.length, figs: P.fig.length, walkers: P.walk, doors: P.door.length, shops: P.shop.length, pools: pools.length, spills: spills.length }; stats.lifePos = P;
  }
  // the ground mask gets the new pools, spills and walled cells (the canvas texture uploads on its first render)
  { const k = MAP_PX / MAP_SPAN, px = (x) => (x - GO.x) * k, pz = (z) => (z - GO.z) * k; cx.globalCompositeOperation = 'lighter';
    cx.fillStyle = 'rgb(40,0,0)'; for (const c2 of cells) { cx.save(); cx.translate(px(c2.x), pz(c2.z)); cx.rotate(-c2.yaw); cx.fillRect(-c2.L / 2 * k, -c2.D / 2 * k, c2.L * k, c2.D * k); cx.restore(); }
    for (const sp of spills) { cx.save(); cx.translate(px(sp.x), pz(sp.z)); cx.rotate(-sp.yaw); cx.fillStyle = `rgba(0,255,0,${sp.a})`; cx.fillRect(-sp.L / 2 * k, -sp.D / 2 * k, sp.L * k, sp.D * k); cx.restore(); }
    for (const p of pools) { const x = px(p.x), y = pz(p.z), r = p.r * k + 1; const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(0,255,0,.6)'); g.addColorStop(1, 'rgba(0,255,0,0)'); cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2); } }
  // R6 T2: the roof-SW cut. The ray from the ridge eye to each tower base must clear the houses so 8 m of stone and staging (top 25.5 m) show: houses on a ray whose slope would raise the cut above 17.5 m are dropped.
  { stats.tbCut = []; for (const tz of BR.towers) { const dx = BR.x - ROOF_EYE.x, dz = tz - ROOF_EYE.z, D = Math.hypot(dx, dz), ux = dx / D, uz = dz / D, sA = (17.5 - EYE_Y) / D; let mx = -1, n = 0;
      for (const list of [near, cot, mid, far]) for (const h of list) { if (h.dead) continue; const rx = h.x - ROOF_EYE.x, rz = h.z - ROOF_EYE.z, t = rx * ux + rz * uz; if (t < 20 || t > D - 20 || Math.abs(rx * uz - rz * ux) > (h.L + h.D) * .35 + 2) continue;
        const s = (GY + h.h * (1 + RF * (h.ty === 3 ? 1.6 : .7)) - EYE_Y) / t; mx = Math.max(mx, s); if (s > sA && t > 100 && !h.set) { h.dead = true; n++; } }
      stats.tbCut.push([Math.round(EYE_Y + mx * D), n]); } }
  mkInst(near, gNear, 'Near', gNearO); mkInst(cot, gCot, 'Cot'); mkInst(extL, [gFar[0], gFar[0]], 'Ext'); mkInst(mid, gMid, 'Mid'); mkInst(far, gFar, 'Far');
  stats.near = near.length; stats.cot = cot.length; stats.mid = mid.length; stats.far = far.length;
  stats.tris = Object.values(wedges).flat().reduce((a, o) => a + o.tris, 0);
  stats.wedgeTris = Object.fromEntries(Object.entries(wedges).map(([k, v]) => [k, v.map((o) => Math.round(o.tris))]));
  // landmarks
  stats.markTrisBy = {};
  stats.skyTris = 0;
  for (const k of ['N', 'E', 'S', 'W']) { const sk = finish(new THREE.Mesh(SKY[k].build(), landMat), 'csSky' + k); sk.frustumCulled = true; sk.geometry.computeBoundingSphere(); stats.skyTris += SKY[k].tris; stats.tris += SKY[k].tris; }
  for (const k of ['N', 'E', 'S', 'W']) { const mk = finish(new THREE.Mesh(LMs[k].build(), landMat), 'csMarks' + k); mk.frustumCulled = true; mk.geometry.computeBoundingSphere(); stats.markTrisBy[k] = Math.round(LMs[k].tris); marksMeshes.push(mk); }
  stats.tris += LM.tris;
  // lamps
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lampPos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(lampSize, 1)); g.setAttribute('aC', new THREE.Float32BufferAttribute(lampCol, 3)); g.setAttribute('aV', new THREE.Float32BufferAttribute(lampV, 3)); g.setAttribute('aSpan', new THREE.Float32BufferAttribute(lampSpan, 1));
    finish(new THREE.Points(g, lampMat), 'csLamps'); stats.lamps = lampSize.length; }
  // smoke puffs over the chimneys, and the domestic columns over ~260 kitchen / parlour stacks (the same mesh and material: no extra call, no extra program)
  { const P = [], C = [], A = [], corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]], idx = [];
    let vi = 0;
    const puff = (x, y, z, par) => { for (const c of corner) { P.push(c[0], c[1], 0); C.push(x, y, z); A.push(...par); } idx.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3); vi += 4; };
    for (const [x, y, z] of smokeSrc) for (let k = 0; k < 7; k++) {   // (round 3: all 7 puffs are emitted)
      const ph = (k + rnd() * .5) / 7, par = [4 + rnd() * 3, ph, .028 + rnd() * .01, .55 + rnd() * .7];
      puff(x, y, z, [par[0], ph * 1.07, par[2], par[3]]);   // all 7 puffs: a continuous, soft plume
    }
    const pos = (h, lx) => { const cy = Math.cos(h.yaw), sy = Math.sin(h.yaw); return [h.x + cy * lx * h.L, GY + h.h * (1 + RF * (h.ty === 3 ? 2 : 1) + .22) + .6, h.z - sy * lx * h.L]; };
    const cand = [], gap = (h) => { const b = (bearing(h.x, h.z) * 180 / Math.PI + 360) % 360, d = Math.hypot(h.x - ROOF_EYE.x, h.z - ROOF_EYE.z); return (b > 85 && b < 130 && d > 120) || (b > 276 && b < 288); };   // the ESE gasholder window and a +-6 degree gap round the Christ Church bearing stay clear
    for (const [list, lx] of [[cot, 0], [near, -.29], [near, .25], [mid, 0], [mid, -.36]]) for (const h of list) { const d = Math.hypot(h.x - ROOF_EYE.x, h.z - ROOF_EYE.z); if (!h.fill && d > 40 && d < 330 && !gap(h) && rnd3() < .5 && !h.dead) cand.push([h, lx, wedgeOf(h.x, h.z)]); }
    const dEye = (c) => Math.hypot(c[0].x - ROOF_EYE.x, c[0].z - ROOF_EYE.z), south = cand.filter((c) => c[2] >= 3 && c[2] <= 5 && dEye(c) > 50 && dEye(c) < 260), rest = cand.filter((c) => !(c[2] >= 3 && c[2] <= 5 && dEye(c) > 50 && dEye(c) < 260));
    const pick = (arr, n) => { const o = []; for (let i = 0; i < n && arr.length; i++) { const j = Math.floor(rnd3() * arr.length); o.push(arr[j]); arr[j] = arr[arr.length - 1]; arr.pop(); } return o; };
    let nd = 0;   // R4 K1: 80 thin domestic columns x 10 puffs, 55 of them in the S / SE / SW wedges at 50-260 m; three of them are lit kitchens
    // R6 S2: 22 of the 80 columns are NEAR plumes: 40-160 m from the ridge, the pot seen from the eye, the plume's top clear of the skyline behind it. They are bigger (1.1-1.6), rise 7-10 m, smear wide and are drawn a little lighter than the sky; two more puffs each.
    const nearOK = (c) => { const [x, y, z] = pos(c[0], c[1]), D = eyeD(x, z), wv = wedgeOf(x, z); if (D < 40 || D > 160 || wv < 2 || wv > 6 || !seen1(x, z, y, .1)) return false;
      const a1 = (y + 6 - EYE_Y) / D, dx = (x - ROOF_EYE.x) / D, dz = (z - ROOF_EYE.z) / D; let mx = -1; for (let t = D + 8; t < 460; t += 8) { const ci = cellOf(ROOF_EYE.x + dx * t, ROOF_EYE.z + dz * t); const hh = ci >= 0 && hgt[ci] > 0 ? hgt[ci] : (t > 300 ? 12 : 0); if (hh > 0) mx = Math.max(mx, (hh - EYE_Y) / t); } return a1 > mx + .012; };
    const chosen = [...pick(south, 55), ...pick(rest, 25)], nearSet = new Set();
    for (let i = 0; i < chosen.length && nearSet.size < 22; i++) if (i >= 8 && nearOK(chosen[i])) nearSet.add(chosen[i]);
    for (const arr of [south, rest]) for (let i = 0; i < arr.length && nearSet.size < 22; i++) if (nearOK(arr[i])) { const j = chosen.findIndex((c, ii) => ii >= 8 && !nearSet.has(c) && !nearOK(c)); if (j < 0) break; nearSet.add(arr[i]); chosen[j] = arr[i]; }
    stats.nearPlumes = nearSet.size;
    for (const cc of chosen) { const [h, lx] = cc, [x, y, z] = pos(h, lx), isNear = nearSet.has(cc), w = .1 + rnd3() * .9 + (nd >= 5 && nd < 8 ? 2 : 0), sp = .04 + rnd3() * .035, sz = isNear ? 1.1 + rnd3() * .5 : .55 + rnd3() * .25, ph0 = rnd3(), nP = isNear ? 8 : 6; for (let k = 0; k < nP; k++) puff(x, y, z, [-sz, (k / nP + ph0 * .3 + rnd3() * .03) % 1, sp, isNear ? 10 + w : w]); nd++; }
    for (let i = 0; i < 32; i++) { const a = i / 32 * TAU + (rnd3() - .5) * .1, r = 300 + (i % 3) * 250 + rnd3() * 60; puff(C0.x + Math.cos(a) * r, 16 + rnd3() * 6, C0.z + Math.sin(a) * r, [.1 + .08 * (r - 300) / 600, 0, .28 + .1 * rnd3(), 0]); }   // the haze band: 32 soft strips, 4-14 m over the roofs, 300-900 m out
    // the engines' steam plumes: 10 puffs each on the smoke mesh, placed by uTrainP / uTrainP2 (aP.x in 0 .. .1 marks them; aP.w = 1 selects the second train)
    for (const t2 of [0, 1]) for (let k = 0; k < 10; k++) puff(0, 0, 0, [.026 + .004 * (k & 3), k / 10, .1, t2]);
    stats.smokeStacks = nd;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(idx);
    finish(new THREE.Mesh(g, smokeMat), 'csSmoke', 1); stats.tris += idx.length / 3; }
  // the lit train (one call)
  const trainGeo = TRAIN.build(), train = finish(new THREE.Mesh(trainGeo, landMat), 'csTrain'), train2 = finish(new THREE.Mesh(trainGeo, landMat), 'csTrain2'); train.matrixAutoUpdate = train2.matrixAutoUpdate = true; stats.tris += TRAIN.tris * 2;

  // ---- per-frame
  const _c = new THREE.Color(), tmp = new THREE.Vector3();
  scene.add(group);
  const api = {
    group, stats, U, on: false, k: 0, dome, freeze: null, opT: null, opS: null, materials: [houseMat, landMat, groundMat, domeMat, lampMat, smokeMat],
    // k: 0 at street level .. 1 above the roofs (camera y 3.5 .. 6); the meshes show from y 5 (the zone code decides), the fog / post follow k smoothly
    wedges, setRoofHide(hide, ridge = false) { for (const [band, list] of Object.entries(wedges)) for (const o of list) { const v = band === 'Ext' && api.camY > 60 ? false : band === 'Near' || band === 'Ext' ? !(hide && (o.w === 6 || o.w === 7 || o.w === 0 || o.w === 1)) : band === 'Cot' ? !((hide && (o.w === 6 || o.w === 7 || o.w === 0 || o.w === 1)) || (ridge && (o.w === 0 || o.w === 1))) : !(ridge && (o.w === 0 || o.w === 1)); if (o.mesh.visible !== v) o.mesh.visible = v; } },   // B8: on the ridge the built map also hides Mid / Far / Cot in N and NE   // on the ridge the built map's facades hide the whole near town W..N..NE
    camY: 0,
    update(camera, t, lift = 0, exposure = 1.5) {
      api.camY = camera.position.y;
      { const tt = api.opT ?? api.freeze ?? t, TL = VIA.len + 120;   // api.opT / api.opS: the opening's time and the express's position along the viaduct (src/opentrain.js): both trains are pure functions of the opening time while it runs   // two trains run the line in 70 s: the up train east to west... (phase TRAIN_PH), the down train the other way (TRAIN_PH2)
        const place = (tr, sTr, dir, uP, uD, uL, uLD, uSmP, uSmD) => {
          const sc = Math.max(0, Math.min(VIA.len - .01, sTr)), v = viaAt(sc), on = sTr >= 0 && sTr < VIA.len && v.leg.idx.has(Math.min(Math.floor(v.sl / 9), v.leg.last)), ux = v.leg.ux * dir, uz = v.leg.uz * dir;
          tr.visible = on; tr.position.set(v.x, 0, v.z); tr.rotation.y = v.leg.yaw + (dir < 0 ? Math.PI : 0);
          uSmP.set(v.x + ux * 4.4, on ? 16.3 : -99, v.z + uz * 4.4); uSmD.set(ux, 0, uz); uL.set(v.x, on ? 0 : -99, v.z); uLD.set(ux, 0, uz);
        };
        place(train, (((tt / 70 + TRAIN_PH) % 1) * TL) - 20, 1, null, null, U.uTr1P.value, U.uTr1D.value, U.uTrainP.value, U.uTrainD.value);
        place(train2, api.opS ?? (((1 - ((tt / 70 + TRAIN_PH2) % 1)) * TL) - 20), -1, null, null, U.uTr2P.value, U.uTr2D.value, U.uTrainP2.value, U.uTrainD2.value); }   // lift: the opening's temporary light boost (main.js) -- the town is lit by the plain night values instead
      U.uTime.value = api.freeze ?? t; U.uComp.value = Math.max(.5, Math.min(1.5, 1.5 / exposure));
      moon.color.getRGB(_c); U.uMoonE.value.set(_c.r, _c.g, _c.b).multiplyScalar(Math.max(0, moon.intensity - lift * 2.2) / Math.PI);
      skyFill.color.getRGB(_c); U.uHemiS.value.set(_c.r, _c.g, _c.b).multiplyScalar(Math.max(0, skyFill.intensity - lift * 2.4) / Math.PI); skyFill.groundColor.getRGB(_c); U.uHemiG.value.set(_c.r, _c.g, _c.b).multiplyScalar(Math.max(0, skyFill.intensity - lift * 2.4) / Math.PI);
      U.uPx.value = resY() / (2 * Math.tan(camera.fov * Math.PI / 360));
      dome.position.copy(camera.position); dome.updateMatrix();
    },
  };
  return api;
}

// the fog the built map gets while the town shows: thin smog above the roofs (so the lane, the chunks and the town share one horizon), the street's own density below
export const CITY_FOG = { low: 0.052, roof: 0.0088, color: new THREE.Color(0.022, 0.03, 0.062) };
export function cityFogDensity(y, k) { return CITY_FOG.low + (CITY_FOG.roof / (1 + Math.max(0, y - 9) * 0.02) - CITY_FOG.low) * k; }
export const cityK = (y) => smooth(3.5, 6.5, y);
