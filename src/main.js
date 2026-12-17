// SILENT NIGHT DELIVERY — house 1 prototype.
import { flakeLamps, makeLod } from './snow.js';
import * as LS from './lampstate.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildLevel, FL2, roomAt, ROOMS } from './level.js';
import { installGi, bakeIrradiance, GI } from './gi.js';
import { buildExterior, START, roofY, CHIMNEY, RIDGE_Y, RIDGE_Z } from './exterior.js';
import { createPlayer } from './player.js';
import { createChild } from './child.js';
import { createPost, RES_W, RES_H } from './post.js';
import { createHUD } from './hud.js';
import { createMarkers, blockedBetween } from './markers.js';
import { texturize, texReady, exclusion, classify } from './texlib.js';
import { santaFaceTex, getSeed, rndCalls } from './textures.js';
import * as A from './audio.js';
import { loadProps } from './models.js';
import { createPuddles, puddleAt } from './puddles.js';
import { createViewmodel } from './viewmodel.js';
import { getQuality, autoTune, bindButtons } from './quality.js';
import { createLoading } from './loading.js';
import { createIntro } from './intro.js';
import { createTutorial, tutorialWanted, tutorialDone } from './tutorial.js';
import { buildStage, TUT_START } from './stage.js';
import { createFlythrough } from './flythrough.js';
import { createDread } from './dread.js';
import { createOpening } from './opening.js';
import { createArchTrain } from './archtrain.js';
import { createCityscape, cityFogDensity, cityK, CITY_FOG } from './cityscape.js';
import { roofSnow } from './roofsnow.js';
import { createSleigh, OPENING_START, PADS as PADS_ } from './sleigh.js';
import { createMenus, sensOf, stepOfSens } from './menus.js';

const DEBUG = /[?&]debug/.test(location.search);
const hud = createHUD();
// opening logo sequence: skipped with ?debug / ?nointro, and after the Restart button's reload
let _restarted = false; try { _restarted = !!sessionStorage.getItem('snd_restart'); sessionStorage.removeItem('snd_restart'); } catch (e) { /* ignore */ }
const intro = (!DEBUG && !/[?&]nointro/.test(location.search) && !_restarted) ? createIntro() : null;
// let the browser paint the title screen before the heavy synchronous scene build below (top-level await; the timeout covers hidden tabs where rAF never fires)
await new Promise(r => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 300); });
const post = createPost(hud.canvas);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0907);
const fogIn = new THREE.Fog(0x120e0a, 3.5, 14), fogOut = new THREE.FogExp2(0x1b2231, 0.052);
scene.fog = fogOut;
const camera = new THREE.PerspectiveCamera(62, RES_W / RES_H, 0.05, 200);
scene.add(camera);

installGi();
const level = buildLevel(scene);
bakeIrradiance(level, ROOMS, roomAt, FL2);
const { refs, lights } = level;
const player = createPlayer(camera, level.colliders);
player.place(TUT_START.x, TUT_START.z, 0);   // title screen: the player stands far from the house, so the interior is culled (the flythrough camera decides what is near)
const child = createChild(scene, refs, level.occluders, level.nav);
const _nBeforeExt = scene.children.length;
const ext = buildExterior(scene, level.colliders, level.interact);
const _laneRoots = scene.children.slice(_nBeforeExt);
const stage = buildStage(scene, level.colliders, level.interact);
ext.lamps.slice(0, 5).forEach((l, i) => post.uniforms.lampPos.value[i].copy(l.position));
post.uniforms.lampPos.value[5].copy((scene.getObjectByName('archLamp') || { position: new THREE.Vector3(-18.5, 3.2, -2.3) }).position);
flakeLamps.value = [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3(0, -99, 0));   // flakes sparkle inside the lamp glow: a copy of the post slots, a slot whose lamp is out sits at y -99 (src/lampstate.js)
LS.update(0); LS.syncSlots(post.uniforms.lampPos.value, flakeLamps.value);   // every outdoor lamp is built: apply its state (steady / pulse / flicker / off) to all its visuals
const moon = new THREE.DirectionalLight(0x7088b0, 0.9); moon.position.set(22, 30, -20); moon.target.position.set(3, 0, 3); scene.add(moon, moon.target);
const skyFill = new THREE.HemisphereLight(0x405880, 0x1a1208, 0.6); scene.add(skyFill);
{ // the sky cylinder is open at the top: a dark lid (same tone as the top of the sky texture) so its rim never shows from the long route
  const lid = new THREE.Mesh(new THREE.CircleGeometry(80, 24), new THREE.MeshBasicMaterial({ color: 0x1a2230, fog: false, side: THREE.DoubleSide })); lid.rotation.x = Math.PI / 2; lid.position.y = 65; lid.name = 'skyLid'; scene.add(lid); ext.skyLid = lid;
}
{ // opening cinematic only: a snowy ground far below the town, so the high shots never show a void (same material key as the lid, so no new shader program)
  const g = new THREE.Mesh(new THREE.CircleGeometry(125, 48), new THREE.MeshBasicMaterial({ color: 0x161d2c, fog: false, side: THREE.DoubleSide, depthWrite: false })); g.rotation.x = -Math.PI / 2; g.position.y = -0.3; g.name = 'cineGround'; g.renderOrder = -12; g.visible = false; scene.add(g); ext.cineGround = g;
}
const puddles = createPuddles(scene, [moon, skyFill, ...ext.lamps]);
// the far town (src/cityscape.js): shown only above the roofs (camera y > 5) in the opening, the title roof shot and on the roof; generated outside the built map's bounds + a margin
const FOG0 = { d: fogOut.density, c: fogOut.color.clone() };
const city = (() => {
  const boxes = [], bb = new THREE.Box3(), skip = new Set([ext.sky, ext.skyLid, ext.cineGround, stage.skyline.group, ext.snow, puddles.mesh]);
  for (const o of scene.children) { if (skip.has(o) || o.isLight || o.isCamera) continue; o.traverse((m) => { if (!m.isMesh) return; bb.setFromObject(m); if (m.name === 'snowDust' || bb.isEmpty() || bb.max.x - bb.min.x > 250 || bb.max.z - bb.min.z > 250) return; boxes.push([bb.min.x, bb.min.z, bb.max.x, bb.max.z]); }); }
  return createCityscape({ scene, moon, skyFill, boxes, resY: () => post.uniforms.res.value.y });
})();
// Santa's sleigh + team + trailer (src/sleigh.js): created after the far town so the town does not reserve its footprint; parked at the lane pad until a run starts
const sleigh = createSleigh({ scene, colliders: level.colliders });
// B6: every ledge-dust mesh gets a 4x coarser twin (same material) for the views that show the town: ledges within 14 m of the roof path keep full detail
const snowDusts = [];
scene.traverse((o) => { if (o.isMesh && o.userData.snowParts) snowDusts.push(o); });
for (const m of snowDusts) makeLod(m, (x, z) => Math.hypot(Math.max(-6 - x, 0, x - 10), Math.max(-2 - z, 0, z - 14)) < 14);
city.stats.snowDustTris = snowDusts.reduce((a, m) => (m.userData.snowTris ? [a[0] + m.userData.snowTris[0], a[1] + m.userData.snowTris[1]] : a), [0, 0]);
let _lodOn = false;
let _chimSmoke = null; scene.traverse((o) => { if (o.name === 'chimneySmoke') _chimSmoke = o; });   // the built map's own chimney smoke planes: pale hard-edged pillars when seen from above, so fainter and darker while the town shows

// ---- zone culling (stage.js): only the part of the long route near the player is drawn. Lights are never touched (the program key must not change).
const _laneItems = [];
{
  const bb = new THREE.Box3(), tb = new THREE.Box3(), im = new THREE.Matrix4();
  const hasLight = (o) => !!o.getObjectByProperty('isLight', true);
  const reg = (o) => {
    if (o.isLight) return;
    if (o.children.length && hasLight(o)) { o.children.forEach(reg); return; }   // a group holding a light is never hidden (three skips invisible lights = new program key)
    o.updateMatrixWorld(true); bb.makeEmpty();
    if (o.isInstancedMesh) { o.geometry.computeBoundingBox(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); tb.copy(o.geometry.boundingBox).applyMatrix4(im.premultiply(o.matrixWorld)); bb.union(tb); } }
    else bb.setFromObject(o);
    _laneItems.push({ o, box: bb.isEmpty() ? null : bb.clone() });
  };
  for (const o of _laneRoots) { if (o === ext.sky || o === ext.snow || o === ext.stranger || o.name === 'passerby') continue; reg(o); }
}
ext.ladder.group.userData.want = false;   // hidden until placed (see setLadder)
const _lampBase = [0, 1, 2, 3, 4, 5].map(i => post.uniforms.lampPos.value[i].clone());
const _lampSlots = _lampBase.map(v => v.clone());
let _zoneT = 0;
const CINE_R = 58, _cd = new THREE.Vector3();   // opening cinematic: extra draw radius (metres) around the ground point the camera looks at
const CINE_CHUNKS = (ch, px, pz) => (ch.name === 'market' && camera.position.y > 7) ? false : (ch.vis(px, pz) || ch.vis(_cg.x, _cg.z));   // the far market block floats as a black slab beside the glide path (nothing under it from up here): left out while high
const _cg = { x: 0, z: 0 };
// the sleigh: drawn by the opening from t 17 s on; hidden on the title / epilogue and inside the house; otherwise (parked prop) only when the camera is within 70 m of its pad
function updateSleighVis() {
  const p = sleigh.isParked();
  if (G.state === 'opening') { sleigh.show(opening.sleighOn); return; }
  const pad = p === 'tut' ? PADS_.tut : PADS_.lane;
  sleigh.show(G.state !== 'title' && G.state !== 'epilogue' && G.phase !== 'inside' && Math.hypot(camera.position.x - pad.x, camera.position.z - pad.z) < 70);
}
function updateZones(force) {
  const px = camera.position.x, pz = camera.position.z, outside = G.phase !== 'inside';
  const cine = G.state === 'opening', far = outside && (px < -22 || (cine && camera.position.y > 6));   // the opening cinematic flies high over the whole town: treated like the long route (sky never writes depth) with a wider draw radius
  const cityOn = outside && G.state !== 'epilogue' && camera.position.y > 5, ck = outside && G.state !== 'epilogue' ? cityK(camera.position.y) : 0;   // above the roofs: the whole built map + the far town
  const lanePVS = cine || cityOn || px >= -21.4 || (px > -36 && pz > -20 && pz < 14);
  const R2 = (cityOn ? 150 : 46) ** 2;
  let gx = 0, gz = 0;   // opening cinematic: also draw what the camera is looking at (the ground point under the view direction), not only what is near it
  if (cine) { camera.getWorldDirection(_cd); const k = _cd.y < -0.05 ? Math.min(150, -camera.position.y / _cd.y) : 60; gx = px + _cd.x * k; gz = pz + _cd.z * k; }
  for (const it of _laneItems) {
    let v = lanePVS;
    if (v && it.box) { const dx = Math.max(it.box.min.x - px, 0, px - it.box.max.x), dz = Math.max(it.box.min.z - pz, 0, pz - it.box.max.z); v = dx * dx + dz * dz < R2; if (!v && cine) { const ex = Math.max(it.box.min.x - gx, 0, gx - it.box.max.x), ez = Math.max(it.box.min.z - gz, 0, gz - it.box.max.z); v = ex * ex + ez * ez < CINE_R * CINE_R; } }
    it.o.visible = v && it.o.userData.want !== false;   // gameplay-hidden roots (the No. 28 ladder) carry userData.want = false and must never be re-shown by culling
  }
  _cg.x = gx; _cg.z = gz;
  for (const ch of stage.chunks) ch.group.visible = cityOn || (cine ? CINE_CHUNKS(ch, px, pz) : ch.vis(px, pz));
  puddles.mesh.visible = outside && px > -25 && pz > -20 && pz < 14;
  if (outside) { ext.sky.position.x = px; ext.sky.position.z = pz; } else { ext.sky.position.x = 3; ext.sky.position.z = -5; }
  ext.cineGround.visible = cine && camera.position.y > 5 && !cityOn; { const hi = !cityOn && !(cine && camera.position.y > 7); for (const n of ['skylineBlocks', 'skyHaze']) { const sb = stage.skyline.group.getObjectByName(n); if (sb) sb.visible = hi; } }   // the flat backdrop stays out of the cinematic's high part (smog hides the far town instead) ext.cineGround.position.x = px; ext.cineGround.position.z = pz;
  ext.skyLid.position.x = ext.sky.position.x; ext.skyLid.position.z = ext.sky.position.z;
  ext.sky.visible = ext.skyLid.visible = !cityOn;   // the town's own dome replaces the 80 m sky cylinder
  stage.skyline.group.position.set(ext.sky.position.x, cityOn ? camera.position.y - 1.65 : 0, ext.sky.position.z); stage.skyline.setMode(far || cityOn, outside);   // (moon stays at the same elevation as seen from the street)
  if (G.state === 'roof' && G.phase !== 'inside') interior.visible = false;   // R4: only the roof hides the interior; the A1 culling in frame() decides elsewhere (the old assignment overrode it: ~500 calls outdoors)
   if (_chimSmoke) { _chimSmoke.visible = !cityOn; _chimSmoke.material.opacity = 0.18; _chimSmoke.material.color.setHex(0x6a6660); } city.group.visible = cityOn; city.setRoofHide(G.state === 'roof', G.state === 'roof' && G.roofT >= 8.9); { const lod = cityOn && (G.state === 'roof' || camera.position.y > 12); if (lod || lod !== _lodOn) {   /* while the twin shows, re-hide every frame: the lane loop re-shows the root mesh */ _lodOn = lod; for (const m of snowDusts) { m.visible = !lod; if (m.userData.lod) m.userData.lod.visible = lod; } } } city.U.uRho.value = 0.012 * Math.pow(40, 1 - ck);   // fades in with the fog: nothing pops at y = 5
  post.uniforms.farKeep.value = ck; city.U.uDith.value = post.floating ? 0 : 1;
  { const nr = cityOn ? 0.3 : 0.05, fr = cityOn ? 1700 : 200; if (camera.near !== nr || camera.far !== fr) { camera.near = nr; camera.far = fr; camera.updateProjectionMatrix(); } }
  if (scene.fog === fogOut) { fogOut.density = ck > 0 ? cityFogDensity(camera.position.y, ck) : FOG0.d; fogOut.color.copy(FOG0.c); if (ck > 0) fogOut.color.lerp(CITY_FOG.color, ck); }   // silhouettes / moon / haze follow the sky and share its depth rule
  // on the long route the sky must not write depth: the post pass would put lamp mist on it and the lit shafts read as grey slabs hanging in the sky
  { ext.sky.material.depthWrite = !far; ext.skyLid.material.depthWrite = !far; ext.sky.renderOrder = ext.skyLid.renderOrder = far ? -10 : 0; }
  // post-process lamp glow: the 6 slots follow the nearest lamps while out on the long route (stable slots: only the ones that fell out of range are reassigned)
  const lp = post.uniforms.lampPos.value, route = far;
  if (route) {
    const pool = [..._lampBase.slice(5), ...stage.lamps], want = pool.map(p => ({ p, d: (p.x - px) ** 2 + (p.z - pz) ** 2 })).sort((a, b) => a.d - b.d).slice(0, 6).map(w => w.p);
    const free = want.filter(w => !_lampSlots.some(s => s.equals(w)));
    for (let i = 0; i < 6 && free.length; i++) if (!want.some(w => w.equals(_lampSlots[i]))) _lampSlots[i].copy(free.shift());
    for (let i = 0; i < 6; i++) lp[i].copy(_lampSlots[i]);
    _zoneT = 1;
  } else if (_zoneT) { for (let i = 0; i < 6; i++) lp[i].copy(_lampBase[i]); _zoneT = 0; }
}

post.pre = puddles.renderReflection;   // reflection rendered before the main pass (see puddles.js)

// ---- graphics quality (src/quality.js): applies live on 'qualitychange'
let _shadowOn = null, _shadowTy = null;
function applyQuality() {
  const cfg = post.setLevel(getQuality());
  const rtp = puddles.mesh.getRenderTarget(); if (rtp && (rtp.width !== cfg.puddle[0] || rtp.height !== cfg.puddle[1])) rtp.setSize(cfg.puddle[0], cfg.puddle[1]);
  const ms = [256, 256, 1024][cfg.shadow];
  for (const k in lights) { const l = lights[k]; if (l.isLight && l.castShadow && l.shadow.mapSize.x !== ms && cfg.shadow > 0) { l.shadow.mapSize.set(ms, ms); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } } }
  // shadow on/off and the shadow filter are part of every lit program's key: re-resolve materials only when that really changed (all variants are prewarmed, see prewarm())
  if (_shadowOn !== cfg.shadow > 0 || _shadowTy !== cfg.shadow) { _shadowOn = cfg.shadow > 0; _shadowTy = cfg.shadow; scene.traverse(o => { const mm = o.material; if (mm) (Array.isArray(mm) ? mm : [mm]).forEach(x => { x.needsUpdate = true; }); }); }
}
window.addEventListener('qualitychange', applyQuality);
applyQuality(); bindButtons(document);

// Santa's glove holding a present (first-person)
const hand = new THREE.Group(); camera.add(hand); hand.position.set(0.33, -0.30, -0.62); hand.rotation.set(-0.12, -0.35, 0.05); hand.scale.setScalar(0.55);
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const handPresent = new THREE.Group(); hand.add(handPresent); handPresent.position.set(-0.07, 0.14, -0.02); handPresent.rotation.set(0.1, 0.5, 0);
{
  // wrapped present: marbled green paper, creases and a painted satin ribbon
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d');
  g.fillStyle = '#1d3a28'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${40 + Math.random() * 30},${80 + Math.random() * 40},${50 + Math.random() * 30},.08)`; g.beginPath(); g.ellipse(Math.random() * 512, Math.random() * 512, 20 + Math.random() * 60, 6 + Math.random() * 14, Math.random() * 3, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(0,0,0,.06)'; g.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(Math.random() * 512, Math.random() * 512); g.lineTo(Math.random() * 512, Math.random() * 512); g.stroke(); }
  g.fillStyle = '#7a6028'; g.fillRect(224, 0, 64, 512); g.fillRect(0, 224, 512, 64);
  g.fillStyle = '#a38a4c'; g.fillRect(238, 0, 8, 512); g.fillRect(0, 238, 512, 8);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(224, 0, 3, 512); g.fillRect(0, 224, 512, 3);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const box = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.16, 0.2, 3, 0.012), new THREE.MeshLambertMaterial({ map: tex }));
  box.scale.setScalar(0.85); handPresent.add(box);
  const parts = [];
  for (const sx of [-1, 1]) { const t = new THREE.TorusGeometry(0.035, 0.01, 6, 12); t.scale(1, 0.7, 0.6); t.rotateZ(sx * 0.5); t.translate(sx * 0.035, 0.09, 0); parts.push(t); }
  for (const sx of [-1, 1]) { const p = new THREE.PlaneGeometry(0.02, 0.07); p.rotateX(-0.6); p.rotateZ(sx * 0.35); p.translate(sx * 0.03, 0.085, 0.03); parts.push(p); }
  const bow = new THREE.Mesh(mergeGeometries(parts.map(p => p.index ? p.toNonIndexed() : p)), new THREE.MeshLambertMaterial({ color: 0x7a6028, side: THREE.DoubleSide }));
  bow.scale.setScalar(0.85); bow.position.y = -0.012; handPresent.add(bow);
}
{
  // glove: lathe hand, fur cuff, tapered sleeve
  const wool = new THREE.MeshLambertMaterial({ color: 0x7a2424, emissive: 0x1a0606 });
  const prof = [[0.001, 0], [0.05, 0.02], [0.065, 0.07], [0.07, 0.12], [0.06, 0.17], [0.05, 0.2], [0.03, 0.23], [0.001, 0.24]].map(p => new THREE.Vector2(p[0], p[1]));
  const palmG = new THREE.LatheGeometry(prof, 16);
  const thumb = new THREE.CapsuleGeometry(0.022, 0.05, 4, 8); thumb.rotateZ(0.35); thumb.translate(-0.075, 0.03, -0.02);
  const palm = new THREE.Mesh(mergeGeometries([palmG, thumb]), wool); palm.rotation.x = Math.PI / 2; palm.position.set(0.02, 0, -0.1); palm.scale.set(1.2, 1, 0.8); hand.add(palm);
  const cg = new THREE.TorusGeometry(0.088, 0.03, 10, 20); const cp = cg.attributes.position;
  for (let i = 0; i < cp.count; i++) { const k = 1 + 0.003 * Math.sin(i * 12.9) / 0.088; cp.setXYZ(i, cp.getX(i) * k, cp.getY(i) * k, cp.getZ(i)); }
  const fc = document.createElement('canvas'); fc.width = fc.height = 256; const fg = fc.getContext('2d');
  fg.fillStyle = '#9d9585'; fg.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) { fg.strokeStyle = i % 2 ? '#8a8070' : '#e0d8c8'; fg.lineWidth = 1; const x = Math.random() * 256, y = Math.random() * 256, an = Math.random() * 6.28, l = 3 + Math.random() * 3; fg.beginPath(); fg.moveTo(x, y); fg.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); fg.stroke(); }
  const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace;
  const cuff = new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ map: ft })); cuff.position.set(0.04, -0.03, 0.14); hand.add(cuff);
  const slG = new THREE.LatheGeometry([[0.075, 0], [0.082, 0.12], [0.09, 0.24], [0.095, 0.34]].map(p => new THREE.Vector2(p[0], p[1])), 16);
  const sp = slG.attributes.position; for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), z = sp.getZ(i), y = sp.getY(i), r = Math.hypot(x, z) || 1, an = Math.atan2(z, x), k = 1 + 0.003 * Math.sin(an * 3 + y * 22) / r; sp.setXYZ(i, x * k, y, z * k); }
  slG.computeVertexNormals();
  const sl = new THREE.Mesh(slG, lam(0xa82a2e));
  sl.rotation.x = Math.PI / 2; sl.position.set(0.04, -0.03, 0.14); hand.add(sl);
}
// rigged arm (public/models/fparms.glb, src/viewmodel.js) replaces the procedural glove above once it has loaded; that one stays as the fallback
const vm = createViewmodel(camera, handPresent);
scene.add(vm.climbRoot);
// real loading progress (0..1) for the loading screen: viewmodel 5%, models 50%, shader prewarm steps 40%, final link wait 5%
const LP = { vm: 0, props: 0, steps: 0, done: 0 };
let loading = null, wantStart = false;
function reportProgress() { if (loading) loading.setTarget(0.02 + 0.98 * (0.05 * LP.vm + 0.5 * LP.props + 0.4 * LP.steps + 0.05 * LP.done)); }
const vmLoaded = vm.load().catch(e => console.warn('viewmodel: using the procedural hand', e)).then(() => { LP.vm = 1; reportProgress(); });
const glove = new THREE.PointLight(0xffa060, 0.09, 0.6, 2); camera.add(glove); glove.position.set(0.1, 0.1, -0.3);

// Santa as seen in the photo
const avatar = new THREE.Group(); scene.add(avatar); avatar.visible = false;
{
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.15, 8), lam(0xa82a2e)); robe.position.y = 0.6; avatar.add(robe);
  const fur = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 8), lam(0xe6dfd2)); fur.position.y = 0.06; avatar.add(fur);
  const headM = new THREE.MeshLambertMaterial({ map: santaFaceTex });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), headM); head.position.y = 1.38; avatar.add(head);
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 8), lam(0xa82a2e)); hood.position.set(0, 1.62, 0.04); hood.rotation.x = -0.35; avatar.add(hood);
  const bob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), lam(0xe6dfd2)); bob.position.set(0, 1.8, 0.14); avatar.add(bob);
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 6), lam(0x5a4632)); sack.position.set(0.3, 1.0, -0.25); avatar.add(sack);
  avatar.userData.head = head;
}

const interior = new THREE.Group(); interior.name = 'interior'; scene.add(interior);
// modelled props, Emily's body and Santa's figure for the photograph
const propsLoaded = loadProps(scene, level, (n, k, total) => { LP.props = k / total; reportProgress(); }).then(res => {
  LP.props = 1; reportProgress();
  if (res.emily) child.attachModel(res.emily);
  if (res.santa) {
    const r = res.santa.scene; r.traverse(o => { if (o.isMesh) o.castShadow = Math.max(...new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).toArray()) >= 0.12; });
    const head = r.getObjectByName('head');
    const box = new THREE.Box3().setFromObject(r); const s = 1.8 / (box.max.y - box.min.y);
    r.scale.setScalar(s);
    if (head && !r.getObjectByName('skin')) { const face = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), new THREE.MeshLambertMaterial({ map: santaFaceTex })); face.scale.setScalar(1); head.add(face); }
    ['lidL', 'lidR'].forEach(n => { r.traverse(o => { if (o.name.startsWith(n)) o.visible = false; }); });
    avatar.children.forEach(ch => { ch.visible = false; }); avatar.add(r);
  }
  // A1: gather everything inside the house box under one identity group so a single flag culls it (child body is positioned later, so it is matched by its candle light)
  const skip = new Set([camera, avatar, vm.climbRoot, stranger2, interior]);
  for (const o of [...scene.children]) {
    if (o.isLight || skip.has(o)) continue;
    if (o !== level.root && !o.userData.interior && !(!o.visible && o.getObjectByProperty('isPointLight', true))) { const b = new THREE.Box3().setFromObject(o); if (b.isEmpty() || b.min.x < 0.05 || b.max.x > 11.5 || b.min.z < 0.3 || b.max.z > 11.5 || b.max.y >= 6.5) continue; }
    interior.attach(o);
  }
  texPass();   // modelled props: GLB materials that are still flat colours
});

let _far = null, _inShadow = true, _frontMode = false; const NEAR_Z = 1.9;
const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _hb = new THREE.Box3(new THREE.Vector3(0.05, 0, 0.3), new THREE.Vector3(11.5, 6.5, 11.5));
// ---------- game state ----------
const G = {
  state: 'title', t: 0, playT: 0, tree: false, stocking: false, letterRead: false, clues: {}, ledger: [], notes: {}, verdict: null, gift: null, hasKey: false, cellarOpen: false, checkpoint: null,
  spotted: 0, holdT: 0, eHeld: false, ePrev: false, noiseHud: 0, said: {}, caughtT: 0, photoURL: null, inNursery: false,
  heartT: 0, crackT: 0, breathT: 0, endStep: 0, phase: 'street', roofT: 0, hoofT: 12, lookYaw: 0, lookPitch: 0,
};
const fly = createFlythrough(camera);
const dread = createDread({ scene, post, reduced: () => matchMedia('(prefers-reduced-motion: reduce)').matches });
const opening = createOpening({ camera, scene, post, dread, hud, sleigh, reduced: () => matchMedia('(prefers-reduced-motion: reduce)').matches });
const archTrain = createArchTrain(scene);   // the train that crosses the viaduct over the player's head when they walk through the Stage A arch (src/archtrain.js)
const radioQueue = []; let radioBusy = 0;
function radio(text, ms = 3600) { radioQueue.push([text, ms]); }
function radioNow(...lines) { radioQueue.unshift(...lines.map(([t, ms]) => [t, ms])); }   // jumps the queue: a hint about the screen the player is looking at right now
function once(key, fn) { if (!G.said[key]) { G.said[key] = true; fn(); } }
// street tutorial (src/tutorial.js): crouch, hide, run, inspect. The street ledger line is kept apart from the 8 house clues (G.ledger / N_CLUES), so x/8 and the score sheet are unaffected.
const tut = createTutorial({ scene, colliders: level.colliders, interact: level.interact, G, player, hud, post, A, camera, noEntryHint: () => noEntryHint(), radio, radioNow, objectives: () => objectives(), showLetter: (t, f) => showLetter(t, f), leaveHide: (s) => leaveHide(s), writeStreetLine });
const LOS = level.occluders.concat(level.glass);   // walls + window panes: what blocks sight for interaction and markers
const mk = createMarkers({ camera, canvas: post.renderer.domElement, root: hud.$('hud'), interact: level.interact, occluders: LOS, G, tut });
function writeStreetLine() { if (G.streetLine) return; G.streetLine = true; hud.toast('帳簿に書き足した　<b>エミリー（7さい）</b>', 3200); A.place(); }

function objectives() {
  if (G.phase !== 'inside') {
    if (tut.on) { hud.objectives(tut.objectives()); return; }
    const lad = G.ladder || 'none';
    const t1 = lad === 'placed' ? '梯子で屋根にのぼる（E）' : lad === 'carry' ? '梯子を28番地へ運び、立てかける（E）' : G.ladderHint ? '通りの奥で、使えそうな梯子を探す' : '28番地の家へ行く';
    hud.objectives([{ text: t1, done: G.phase === 'roof' }, { text: '煙突から中へ入る', done: false }]); return;
  }
  hud.objectives([
    { text: 'ツリーの下にプレゼント', done: G.tree },
    { text: '二階・子ども部屋の靴下', done: G.stocking },
    { text: `帳簿の手がかり ${G.ledger.length} / ${N_CLUES}`, done: G.ledger.length >= N_CLUES },
    { text: '暖炉から煙突で帰る', done: false },
    ...(G.hasKey ? [{ text: '地下室の鍵', done: true }] : []),
  ]);
}

function resetWorld(fromCheckpoint) {
  const cp = fromCheckpoint && G.checkpoint;
  if (!cp) { G.tree = false; G.stocking = false; G.letterRead = false; G.hasKey = false; G.cellarOpen = false; G.clues = {}; G.ledger = []; G.notes = {}; G.gift = null; G.verdict = null; }
  else if (!G.gift) G.verdict = null;   // a stamp not yet followed by a gift is forgotten; once the gift is given the verdict stays with it   // read clues, the ledger and the chosen gift survive a checkpoint restart (they are knowledge / already placed); a restart without a checkpoint wipes them with the rest
  else { G.hasKey = !!cp.hasKey; G.cellarOpen = !!cp.cellarOpen; }          // the key / open cellar only survive a checkpoint saved after they happened
  level.refs.key.visible = !G.hasKey; for (const k in level.doors) if (k !== 'cellar') level.doors[k].reset(); level.doors.cellar.set(G.cellarOpen, true); A.musicLevel(G.cellarOpen ? 1.5 : 0.5);
  refs.presentTree.visible = G.tree; refs.stockingPresent.visible = G.stocking; refs.setGift(G.gift); refs.letter.visible = !G.letterRead; epilogueRestore(); closeMenus();
  if (cp) player.place(cp.x, cp.z, cp.yaw, cp.y || 0); else player.place(level.spawn.x, level.spawn.z, level.spawn.yaw);
  player.crouch = true; player.eye = 0.8;
  child.reset(cp ? 9 : 14); if (G.hide) leaveHide(true); G.patrolT = G.tree && !G.patrolDone ? 18 : -1;
  G.holdT = 0; vm.reset(!(G.tree && G.stocking)); objectives();
}

// ---------- input ----------
const canvas = hud.canvas;
function lock() { if (!DEBUG && canvas.requestPointerLock) { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* ignore */ } } }
addEventListener('keydown', (e) => {
  player.keys[e.code] = true;
  if (e.code === 'KeyE') G.eHeld = true;
  if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) { if (G.state === 'play' && (G.phase === 'inside' || (G.phase === 'street' && G.streetLine))) openLedger(); else if (G.state === 'ledger') closeLedger(); } }
  if (G.state === 'ledger' && e.code === 'Escape') closeLedger();
  if (G.state === 'note' && !e.repeat) { if (e.key === '1') writeNote(0); else if (e.key === '2') writeNote(1); else if (e.key === '3' || e.code === 'Escape') closeNote(); }
  if (G.state === 'sack') { const g = giftsFor(G.verdict)[+e.key - 1]; if (/^[1-9]$/.test(e.key) && g) chooseGift(g.id); }
  if (G.state === 'ledger' && !e.repeat && !G.gift) { if (e.key === '1') stamp('good'); else if (e.key === '2') stamp('bad'); }
  if (e.code === 'Escape' && G.state === 'play' && DEBUG) pause(true);
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => { player.keys[e.code] = false; if (e.code === 'KeyE') G.eHeld = false; });
addEventListener('blur', () => { player.keys = {}; G.eHeld = false; });
document.addEventListener('mousemove', (e) => {
  const locked = document.pointerLockElement === canvas || (DEBUG && e.buttons);
  if (G.state === 'climb' && locked) { G.lookYaw = Math.max(-1.22, Math.min(1.22, G.lookYaw - e.movementX * player.sens)); G.lookPitch = Math.max(-1.2, Math.min(0.5, G.lookPitch - e.movementY * player.sens * (player.invertY ? -1 : 1))); return; }
  if (G.state === 'roof' && locked) { const ly = G.roofFree ? Math.PI : 1.2; G.lookYaw = Math.max(-ly, Math.min(ly, G.lookYaw - e.movementX * player.sens)); G.lookPitch = Math.max(-0.7, Math.min(0.7, G.lookPitch - e.movementY * player.sens * (player.invertY ? -1 : 1))); return; }
  if (G.state !== 'play') return;
  if (locked) player.look(e.movementX || 0, e.movementY || 0);
});
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== canvas && G.state === 'play') pause(true); else if (document.pointerLockElement !== canvas && G.state === 'opening') opening.skip(); });
// the opening cinematic: Esc / Enter / Space / click skip it (Esc replaces pause while it plays)
addEventListener('keydown', (e) => { if (G.state === 'opening' && !e.repeat && (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter')) { e.preventDefault(); e.stopPropagation(); opening.skip(); } }, true);   // stopPropagation: the debug-build Esc -> pause handler must not see the same key press
addEventListener('pointerdown', (e) => { if (G.state === 'opening') { e.preventDefault(); opening.skip(); } }, true);
canvas.addEventListener('click', () => { if (G.state === 'roof' || G.state === 'climb') lock(); });
canvas.addEventListener('click', () => { if (G.state === 'play') lock(); });

let _pauseRedraw = 0;   // the paused frame is frozen (the loop skips rendering); a quality change / resize asks for a fresh one
window.addEventListener('qualitychange', () => { _pauseRedraw = 3; });
function pauseInfo() {   // the real current objective and ledger count for the pause screen's left block
  const L = hud.lastObjectives || [], o = L.find(x => !x.done) || L[L.length - 1];
  return { text: o ? o.text : '28番地の家へ行く', ledger: G.ledger.length, total: N_CLUES };
}
function pauseTick(dt) {   // paused inside the house: now and then a faint creak or a distant footstep (kept silent with reduced motion off-limits: sound only)
  if (G.phase !== 'inside' || (G.pauseT -= dt) > 0) return;
  G.pauseT = 7 + Math.random() * 11;
  if (Math.random() < 0.5) A.creak(0.16); else { A.step('walk', 0.14); setTimeout(() => A.step('walk', 0.1), 640); }
}
function pause(on) {
  if (on) { G.state = 'paused'; hud.prompt(null); player.keys = {}; hud.lockNote(null); hud.show('hud', false); menus.setPause(pauseInfo()); menus.open('pause'); G.pauseT = 6 + Math.random() * 6; }
  else { G.state = 'play'; menus.close(); hud.show('hud'); lock(); if (!DEBUG) setTimeout(() => { if (G.state === 'play' && document.pointerLockElement !== canvas) hud.lockNote('クリックで操作に戻る'); }, 500); }
}
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === canvas) hud.lockNote(null); });
const resetTut = () => { tutorialDone(false); };
const menus = createMenus({
  start: () => commence(),
  tutorial: resetTut,
  resume: () => pause(false),
  restart: () => { try { sessionStorage.setItem('snd_restart', '1'); } catch (e) { /* ignore */ } location.reload(); },
  apply(k, v) {
    if (k === 'sens') player.sens = sensOf(v);
    else if (k === 'vol') A.setVolume(v / 100);
    else if (k === 'invert') player.invertY = v === 'on';
    else if (k === 'subs') document.documentElement.style.setProperty('--subscale', { s: 0.85, m: 1, l: 1.3 }[v] || 1);
  },
});
menus.init(); menus.open('title');
{ // title ambience (src/audio.js) starts with the first key press / click: browsers keep audio locked until then
  const go = () => { removeEventListener('pointerdown', go, true); removeEventListener('keydown', go, true); if (G.state === 'title') { A.initAudio(); A.titleAmbience(true); } };
  addEventListener('pointerdown', go, true); addEventListener('keydown', go, true);
}

// per frame while the opening lock is on: wait for the radio to finish, then release (failsafe 20 s)
function lockTick(dt) {
  const L = G.openLock; if (!L) return;
  L.t += dt;
  if (!L.queued) { L.delay -= dt; if (L.delay <= 0) { L.queued = true; G.openOpen(); } }
  const idle = L.queued && radioQueue.length === 0 && radioBusy <= 0;
  L.quiet = idle ? L.quiet + dt : 0;
  if (L.quiet >= 0.5 || L.t >= 20) {
    G.openLock = null; player.frozen = false; player.keys = {}; G.eHeld = false; hud.lockNote(null);
    hud.tutKey('<kbd>W A S D</kbd> 歩く　<kbd>マウス</kbd> 見回す'); if (G.phase === 'street' && tut.on) tut.T.hint = null;
    if (!tutOn()) setTimeout(() => { if (!G.openLock) hud.tutKey(null); }, 6000);
  }
}
const tutOn = () => G.phase === 'street' && tut.on;
let gameReady = false;
const NOLOCK = /[?&]nolock/.test(location.search), NOOPENING = /[?&]noopening/.test(location.search);
function startGame(opts = {}) {
  A.initAudio();
  post.uniforms.fade.value = 1; menus.close(); hud.show('hud'); camera.fov = 62; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0); G.commence = null; G.fadeIn = true; A.titleAmbience(false); dread.off();
  const doTut = tutorialWanted(); G.streetLine = false;
  G.ladderHint = false; setLadder('none');
  G.phase = 'street'; const noOp = !!(opts.noOpening || NOOPENING), S0 = doTut ? TUT_START : (noOp ? START : OPENING_START); sleigh.park(doTut ? 'tut' : 'lane'); player.place(S0.x, S0.z, S0.yaw); player.crouch = false; player.eye = 1.55; objectives();
  A.wind(true);
  player.frozen = true; player.keys = {}; G.eHeld = false;
  if (!opts.noOpening && !NOOPENING) {   // the opening cinematic (src/opening.js) plays first; the normal start (beginPlay) runs when it ends or is skipped
    G.state = 'opening'; hud.show('hud', false); vm.root.visible = false; lock();
    opening.begin(S0, doTut, (skipped) => finishOpening(skipped, opts, doTut));
    return;
  }
  beginPlay(opts, doTut);
}
// the cinematic is over (or skipped): the camera is exactly where the player's first-person view starts, then the normal start-of-run happens
function finishOpening(skipped, opts, doTut) {
  vm.root.position.y = 0; hand.position.y = -0.30;
  player.update(0, false);   // snaps the camera to the player's eye / yaw / pitch
  camera.fov = 62; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0);
  hud.show('hud'); post.uniforms.fade.value = 1; G.fadeIn = true;   // skip and natural end are identical: both come out of black
  if (!DEBUG && document.pointerLockElement !== canvas) hud.lockNote('クリックで操作に戻る');
  beginPlay(opts, doTut);
}
function beginPlay(opts, doTut) {
  A.musicBox(0, 1); A.windLevel(0.06, 0.5); A.carolStart();
  [0, 2.6, 5.2].forEach(d => setTimeout(() => A.bell(0.9), 300 + d * 1000));
  G.state = 'play'; G.playT = 0; lock();
  // opening lock: no walking / crouching / interacting (mouse look still works) until the opening radio lines are over
  G.openLock = (opts.nolock || NOLOCK) ? null : { t: 0, delay: 1.2, queued: false, quiet: 0 };
  player.frozen = !!G.openLock; player.keys = {}; G.eHeld = false;
  const open = () => {
    radio('……真夜中の鐘だ。聞こえるか、新入り。ここはホワイトチャペル。');
    if (!doTut) { radio('高架をくぐった先が、<b>28番地</b>の家だ。まずは行ってみろ。', 4200); radio('この辺りは物騒だ。寄り道するな。走るなよ、鈴の音はよく響く。', 4200); }
    else radio('駅から28番地まで、歩いて行く。夜道の歩き方も教える。……見られるな。', 4200);
  };
  if (G.openLock) { G.doTut = doTut; } else setTimeout(open, 1200);
  G.openOpen = open;
  if (doTut) tut.begin(); else tut.skipAll();
  if (G.openLock) hud.lockNote('無線を聞いている……');
  objectives();
}
loading = createLoading({ onBegin: () => enterPlay() });
function enterPlay() { if (G.state !== 'title') return; loading.hide(300); startGame(); }
// Start: straight into play when everything is already prewarmed, otherwise show the loading screen until it is
function commence() {
  if (G.state !== 'title' || G.commence || (intro && intro.active)) return;
  lock();   // from the user's gesture, as before (Enter / click); startGame asks again once the screen has faded
  if (gameReady) { G.commence = { t: 0 }; menus.close(); return; }
  if (wantStart) return; wantStart = true;
  menus.close(); loading.show(); reportProgress();
}
// end of loading: bar fills, then try to take the pointer lock; when the browser refuses (no fresh user gesture) ask for a click instead
function finishLoading() {
  const go = () => {
    if (G.state !== 'title') return;
    if (DEBUG || !canvas.requestPointerLock) { enterPlay(); return; }
    let settled = false;
    const done = (ok) => { if (settled) return; settled = true; document.removeEventListener('pointerlockchange', onChange); document.removeEventListener('pointerlockerror', onErr); if (ok) enterPlay(); else loading.askClick(); };
    const onChange = () => done(document.pointerLockElement === canvas), onErr = () => done(false);
    document.addEventListener('pointerlockchange', onChange); document.addEventListener('pointerlockerror', onErr);
    try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => done(false)); } catch (e) { done(false); }
    setTimeout(() => done(document.pointerLockElement === canvas), 500);
  };
  let fired = false; const once1 = () => { if (!fired) { fired = true; go(); } };
  const hold = +((/[?&]loadhold=(\d+)/.exec(location.search) || [])[1] || 0);   // test hook: keep the finished loading screen up for N ms
  setTimeout(() => { loading.whenFull(once1); setTimeout(once1, 2500); }, hold);
}
hud.$('btnLetter').addEventListener('click', () => { hud.show('letter', false); G.state = 'play'; lock(); if (G.afterLetter) { const f = G.afterLetter; G.afterLetter = null; f(); } });
hud.$('btnRetry').addEventListener('click', () => {
  hud.show('caught', false); hud.show('hud'); post.uniforms.color.value = 0; post.uniforms.danger.value = 0;
  resetWorld(true); A.musicBox(0, 1); G.state = 'play'; lock();
  radio('……もう一度だ。今度はしくじるな。');
});
hud.$('btnSave').addEventListener('click', () => {
  if (!G.photoURL) return;
  const a = document.createElement('a'); a.href = G.photoURL; a.download = 'silent-night-delivery-photo.png'; document.body.appendChild(a); a.click(); a.remove();
});

function showLetter(text, after) {
  G.state = 'letter'; player.keys = {}; G.eHeld = false; if (document.exitPointerLock) document.exitPointerLock();
  hud.$('letterText').innerHTML = text; hud.show('letter'); G.afterLetter = after;
}


// ---------- Good or Naughty?: clues, Santa's ledger (Tab), the sack menu ----------
const N_CLUES = 8;
const CLUES = {   // fact = the neutral line auto-written to the ledger; reads = the two readings the player picks from (ok = the correct one, which needs other clues to be seen)
  1: { fact: '割れた花瓶と、母の書き置き', reads: [{ mark: '悪い', cls: 'bad', line: '花瓶を割った', ok: false }, { mark: '？', cls: 'q', line: '本当にあの子が割ったのか', ok: true }], text: '母の書き置き\n「おばあさまの花瓶を割った\nエミリーは、クリスマスの\nプディング抜き」<small>母</small>' },
  2: { fact: 'かけらに、猫の足跡と灰色の毛', reads: [{ mark: '？', cls: 'q', line: '花瓶を割ったのは猫', ok: true }, { mark: '？', cls: 'q', line: 'たまたま猫が通っただけ', ok: false }], text: '割れた花瓶のかけらに、泥のついた小さな足跡と、灰色の毛がついている。\n……猫の足跡？' },
  3: { fact: '12月のお手伝い表', reads: [{ mark: 'いい', cls: 'good', line: '毎日お手伝いをした', ok: true }, { mark: '悪い', cls: 'bad', line: '24日だけさぼった', ok: false }], text: 'エミリーのお手伝い表\n12月は、毎日金の星がついている。\n（24日の欄だけ、まだ空いている）' },
  4: { fact: '髪を切られた人形と、裁縫ばさみ', reads: [{ mark: '悪い', cls: 'bad', line: '人形の髪を切った（いたずら）', ok: false }, { mark: '？', cls: 'q', line: 'かたい人形がこわかった', ok: true }], text: '棚の人形と同じ顔の人形。\n髪だけが、ざくざくに切り落とされている。\n床に、小さな裁縫ばさみ。' },
  5: { fact: 'サンタへの手紙', reads: [{ mark: '願い', cls: 'wish', line: '新しい人形がほしい', ok: false }, { mark: '願い', cls: 'wish', line: 'やわらかい人形がほしい', ok: true }], text: 'サンタさんへ\nあたらしい　おにんぎょうが\nほしいです<small>エミリー</small>', back: '<span style="font-size:.78em">（うらに、ちいさな字で）\nメイベルみたいな、\nやわらかいの。\nかたいお人形はこわい</span>' },
  6: { fact: '枕の下の紙きれ', reads: [{ mark: 'いい', cls: 'good', line: '猫をかばって黙っていた', ok: true }, { mark: '悪い', cls: 'bad', line: '花瓶のことで嘘をついた', ok: false }], text: '枕の下の紙きれ\n「おかあさまに　かびんのこと\nいえなかった。\nねこちゃんが　おこられるから。」<small>エミリー</small>' },
  7: { fact: '「まずしい人へ」の缶', reads: [{ mark: 'いい', cls: 'good', line: 'おこづかいを寄付', ok: true }, { mark: '悪い', cls: 'bad', line: 'お金をこっそり貯めている', ok: false }], text: '小さな缶。ふたに、\n「まずしい人へ　エミリーより」\n中に、銅貨が数枚。' },
  8: { fact: 'エプロンと、砂糖菓子の包み紙', reads: [{ mark: '悪い', cls: 'bad', line: '砂糖菓子をつまみ食い', ok: true }, { mark: '？', cls: 'q', line: '料理番の数えまちがい', ok: false }], text: '子ども用の小さなエプロン。ポケットから、ねずみの形の砂糖菓子の包み紙がのぞいている。\n\n留められたメモ：\n「砂糖菓子のねずみが　また足りない」<small>料理番</small>' },
};
const GIFTS = [
  { id: 'rag', v: 'good', name: '手編みの布人形', desc: '毛糸の髪の、やわらかな人形。少し不格好だが、ひとりの夜にも抱いていられる。' },
  { id: 'book', v: 'good', name: '絵本', desc: '雪の夜の物語。誰の手にもやさしい、無難な贈り物だ。' },
  { id: 'porcelain', v: 'good', name: '陶器の人形', desc: '棚の人形たちと同じ顔。冷たく、硬く、よく出来ている。' },
  { id: 'coal', v: 'bad', name: '石炭', desc: '悪い子への贈り物。黒く、重く、冷たい。' },
  { id: 'rod', v: 'bad', name: '小枝のむち', desc: '白樺の枝を束ねた、躾のむち。贈るほうの手も、少し痛い。' },
];
const giftsFor = (v) => GIFTS.filter(g => g.v === v);
const VERDICT = { good: 'いい子', bad: '悪い子' };
function renderGifts() {
  const list = giftsFor(G.verdict);
  hud.$('gifts').innerHTML = list.map((g, i) => `<button type="button" class="gift" data-g="${g.id}"><kbd>${i + 1}</kbd><span class="jp">${g.name}</span><span class="ds">${g.desc}</span></button>`).join('');
  hud.$('sackVerdict').innerHTML = G.verdict ? `判定　<b class="${G.verdict}">${VERDICT[G.verdict]}</b>` : '';
}
hud.$('gifts').addEventListener('click', (e) => { const b = e.target.closest('button.gift'); if (b && G.state === 'sack') chooseGift(b.dataset.g); });
function stamp(v) {   // the ink stamp can be changed until the gift is given
  if (G.gift || G.state !== 'ledger' || G.phase !== 'inside') return;
  const again = G.verdict === v; G.verdict = v; renderVerdict(!again);
  A.place();
}
function renderVerdict(anim) {
  for (const b of hud.$('stamps').children) {
    const on = b.dataset.v === G.verdict; b.classList.toggle('inked', on); b.classList.toggle('faded', !!G.verdict && !on); b.disabled = !!G.gift && !on; b.setAttribute('aria-pressed', on);
    if (on && anim) { b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); } else if (!on) b.classList.remove('hit');
  }
  hud.$('vNote').textContent = G.gift ? '贈り物は、もう靴下の中だ。' : G.verdict ? `「${VERDICT[G.verdict]}」。変えるなら、靴下に入れるまでだ。` : 'どちらかに判を押せ。贈り物を選ぶのは、それからだ。';
}
for (const b of hud.$('stamps').children) b.addEventListener('click', () => stamp(b.dataset.v));
function ledgerHTML() {
  let h = G.streetLine ? '<li class="found q"><span class="mk">住人</span><span class="tx">エミリー（7さい）／ハートリー家</span></li>' : '';
  const edit = !G.gift && G.phase === 'inside';
  for (let i = 0; i < N_CLUES; i++) {
    const id = G.ledger[i], c = CLUES[id];
    if (!c) { h += '<li class="blank"><span class="mk">・</span><span class="tx">……</span></li>'; continue; }
    const r = c.reads[G.notes[id]], e = edit ? ` edit" data-id="${id}" role="button" tabindex="0` : '';
    h += r ? `<li class="found ${r.cls}${e}"><span class="mk">${r.mark}</span><span class="tx"><small>${c.fact}</small><span class="rd">${r.line}</span></span></li>`
           : `<li class="found open${e}"><span class="mk">・</span><span class="tx"><small>${c.fact}</small><span class="rd">（未記入）</span></span></li>`;
  }
  return h;
}
function renderLedger() { renderVerdict(false); hud.$('ledgerLines').innerHTML = ledgerHTML(); hud.$('ledgerCount').textContent = `${G.ledger.length} / ${N_CLUES}`; hud.$('sackLines').innerHTML = ledgerHTML(); hud.$('sackCount').textContent = `${G.ledger.length} / ${N_CLUES}`; }
function openLedger() {
  hud.$('ledger').classList.toggle('street', G.phase !== 'inside');
  G.state = 'ledger'; player.keys = {}; G.eHeld = false; hud.prompt(null); hud.ring(0); renderLedger(); hud.show('ledger'); if (document.exitPointerLock) document.exitPointerLock();
  if (G.ledger.length >= 3) once('verdictHelp', () => radioNow(['帳簿の下に、判を押す欄がある。<b>いい子</b>か<b>悪い子</b>か、まず判定しろ。', 4600], ['贈り物を選ぶのは、その後だ。判は、靴下に入れるまでは押し直せる。', 4600]));
}
function closeLedger() { hud.show('ledger', false); G.state = 'play'; lock(); }
hud.$('btnLedger').addEventListener('click', () => { if (G.state === 'ledger') closeLedger(); });
hud.$('ledgerLines').addEventListener('click', (e) => { const li = e.target.closest('li.edit'); if (li && G.state === 'ledger') openNote(+li.dataset.id, 'ledger'); });
hud.$('ledgerLines').addEventListener('keydown', (e) => { const li = e.target.closest('li.edit'); if (li && G.state === 'ledger' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openNote(+li.dataset.id, 'ledger'); } });
function openNote(id, from) {   // the reading picker: right after a clue letter closes, or from a ledger line; locked once the gift is in the stocking
  if (G.gift || !G.clues[id] || G.phase !== 'inside') return;
  const c = CLUES[id]; G.noteId = id; G.noteFrom = from; G.state = 'note'; player.keys = {}; G.eHeld = false; hud.prompt(null); hud.ring(0);
  hud.$('noteNo').textContent = `${G.ledger.indexOf(id) + 1} / ${N_CLUES}`; hud.$('noteFact').textContent = c.fact;
  hud.$('noteReads').innerHTML = c.reads.map((r, k) => `<button type="button" class="rd2 ${r.cls}${G.notes[id] === k ? ' cur' : ''}" data-k="${k}"><kbd>${k + 1}</kbd><span class="mk">${r.mark}</span><span>${r.line}</span></button>`).join('');
  hud.show('note'); if (document.exitPointerLock) document.exitPointerLock();
}
function closeNote() {
  hud.show('note', false); const from = G.noteFrom; G.noteFrom = null;
  if (from === 'ledger') { G.state = 'ledger'; renderLedger(); } else { G.state = 'play'; lock(); }
}
function writeNote(k) {
  const id = G.noteId; if (G.state !== 'note' || !CLUES[id] || !CLUES[id].reads[k]) return;
  G.notes[id] = k; A.place(); closeNote();
  if (id === 1 && k === 0 && !G.clues[2] && !G.clues[6]) once('vaseHint', () => radioNow(['花瓶の行、本当にそうか？', 3400]));
}
hud.$('noteReads').addEventListener('click', (e) => { const b = e.target.closest('button.rd2'); if (b && G.state === 'note') writeNote(+b.dataset.k); });
hud.$('btnNoteLater').addEventListener('click', () => { if (G.state === 'note') closeNote(); });
const readScore = () => Object.keys(CLUES).filter(id => G.notes[id] !== undefined && CLUES[id].reads[G.notes[id]].ok).length;
const MENTOR = (n) => n >= 8 ? '全部読めてたな。……あの子のこと、よく見てた' : n >= 5 ? '悪くない読みだ' : n >= 2 ? '帳簿は、見たままを書く場所じゃないぞ' : 'お前、ちゃんと読んだか？';
function openSack() {
  G.state = 'sack'; player.keys = {}; G.eHeld = false; G.holdT = 0; hud.prompt(null); hud.ring(0); renderLedger(); renderGifts(); hud.show('sack'); if (document.exitPointerLock) document.exitPointerLock();
}
function chooseGift(id) {
  const gd = GIFTS.find(g => g.id === id); if (!gd || gd.v !== G.verdict) return;   // the sack only holds what matches the stamped verdict
  G.gift = id; G.stocking = true; refs.setGift(id); refs.stockingPresent.visible = true; A.place();
  G.checkpoint = { x: player.pos.x, z: player.pos.z, yaw: player.yaw, y: FL2, hasKey: G.hasKey, cellarOpen: G.cellarOpen };
  hud.show('sack', false); G.state = 'play'; lock(); objectives(); vm.carry = !(G.tree && G.stocking);
  radio('上出来だ。暖炉へ戻れ。来た道を帰るんだ。');
}
function closeMenus() { hud.show('ledger', false); hud.show('sack', false); hud.show('note', false); }
function readClue(id) {
  const c = CLUES[id], first = !G.clues[id];
  if (first) { G.clues[id] = true; G.ledger.push(id); objectives(); }
  if (id === 6) { const x = 2.3, z = 4.2; A.rustle(); child.hear({ kind: 'creak', loud: 0.3, x, y: 0.5, z }); G.noiseHud = Math.max(G.noiseHud, 0.4); }   // the diary page rustles right beside the sleeper
  const done = () => {
    if (G.notes[id] === undefined) openNote(id, 'letter');
    if (!first) return;
    hud.toast(`帳簿に記録した　${G.ledger.length} / ${N_CLUES}`, 2800);
    once('ledgerHelp', () => { radio('見つけたことは、帳簿に記録しておいた。どう読むかは、お前が書き込め。<b>Tab</b>で開ける。', 4400); radio('あの子がいい子か悪い子か、見極めるのが仕事だ。……よく読んでおけ。', 4400); });
    if (G.ledger.length >= N_CLUES) once('allClues', () => radio('帳簿が埋まったな。あとは、判を押して、靴下に何を入れるかだ。', 3800));
  };
  showLetter(c.text, c.back ? () => showLetter(c.back, done) : done);
}

// ---------- interaction ----------
const ray = new THREE.Raycaster(); ray.far = 2.1; const losRay = new THREE.Raycaster(); const _c0 = new THREE.Vector2(0, 0);
const LOCKED = {
  cellar: '地下室の扉。鍵がかかっている。<br>……下から、オルゴールの音がする？',
  house2: '今夜はまだだ。28番地が先だ。',
  front_out: '28番地の玄関。鍵がかかっている。',
  locked_front: '鍵がかかっている。出口は煙突だけだ。',
  locked_back: '勝手口。鍵がかかっている。',
  cellar: '地下室の扉。鍵がかかっている。<br>……下から、オルゴールの音がする？',
  parents: '両親の寝室。中から寝息が聞こえる。<br>鍵がかかっている。',
  pies: 'ミンスパイとシェリー酒。<br>「サンタさんへ」と書いてある。',
  dolls: '同じ顔の人形が、みんなこっちを見ている。',
  mirror: '赤いローブの新人サンタが映っている。<br>顔色が悪い。',
};
const OUTSIDE_ACTIONS = new Set(['house2', 'front_out', 'ladder', 'ladder_take', 'hide_barrel', 'inspect_plate', 'inspect_box']);   // street-side actions (tutorial ones are only in level.interact while the tutorial runs)
// door creaks go down the same path as a creaking board: heard by Emily (child.hear) and shown on the noise meter
function doorNoise(loud, x, z, fl = 0) {
  loud *= player.crouch ? 0.45 : 1;
  A.creak(loud * 1.6); setTimeout(() => A.creak(loud * 0.8), 300);
  child.hear({ kind: 'creak', loud, x, y: fl * FL2 + 0.2, z }); G.noiseHud = Math.max(G.noiseHud, loud * 1.5);
}
const wallBetween = (d) => { const b = ray.intersectObjects(level.occluders, false); return b.length > 0 && b[0].distance < d - 0.05; };   // the key must be in line of sight, not behind the panelling
function toggleDoor(d, kind) {
  if (d.open) {
    const who = [{ x: player.pos.x, z: player.pos.z }]; if (child.up) who.push({ x: child.pos.x, z: child.pos.z });
    if (Math.abs(player.pos.y - (d.def && d.def.fl ? FL2 : 0)) < 1.5 && d.swingBlocked(who, 0.35)) { hud.toast('扉の動く場所に立っていて、閉められない。', 2200); return; }
  }
  const v = !d.open, mx = d.hx + d.ux * d.w / 2, mz = d.hz + d.uz * d.w / 2, fl = d.def ? d.def.fl : 0;
  d.set(v);
  if (kind === 'closet') { doorNoise(0.3, mx, mz); if (v) once('closet', () => hud.toast('階段下の物置。扉が低い。しゃがまないと入れない。', 3400)); }
  else if (kind === 'cellar') {
    G.cellarOpen = v; doorNoise(0.4, mx, mz); A.musicLevel(v ? 1.5 : 0.5);
    if (v) { A.keyGet(); hud.toast('鍵が回った。扉が軋みながら開く。', 3000);
      once('cellarOpen', () => { radio('……下から、はっきり聞こえるな。オルゴールだ。', 3800); radio('縄に札が下がっている。立入禁止だ。降りるなよ、新入り。', 4200); }); }
  } else doorNoise(v ? 0.28 : 0.22, mx, mz, fl);
}
for (const k in level.doors) { const d = level.doors[k]; d.blockCheck = (dd) => { const c = dd.col; if (!c) return false; const hit = (x, z, r) => { const cx = Math.max(c.x0 - 0.05, Math.min(x, c.x1 + 0.05)), cz = Math.max(c.z0 - 0.05, Math.min(z, c.z1 + 0.05)); return (x - cx) ** 2 + (z - cz) ** 2 < r * r; }; return hit(player.pos.x, player.pos.z, 0.32) || (child.up && hit(child.pos.x, child.pos.z, 0.35)); }; }
function takeKey() {
  G.hasKey = true; level.refs.key.visible = false; A.keyGet(); objectives(); hud.toast('地下室の鍵を手に入れた', 2600);
  once('key', () => { radio('……鍵か。そんな所にしまってあったとはな。', 3400); radio('台所の奥、裏階段の下の扉が地下室だ。開けるかどうかは、お前が決めろ。', 4400); });
}
// ---------- the ladder: found at the dead end of the lane, carried over the shoulder, leaned on No. 28 ----------
// G.ladder: 'none' (still in the lane) | 'carry' | 'placed'. It only resets on a new game (a reset inside the house never touches it).
const carryLadder = new THREE.Group(); carryLadder.name = 'carryLadder';
{ const parts = [], len = 3.4, y0 = -1.0;   // upright: rails run along local y (x = +-0.2), rungs along x; local origin = the grip height. The carry pose lives in viewmodel.js
  [-0.2, 0.2].forEach(dx => parts.push(new THREE.CylinderGeometry(0.04, 0.04, len, 6).translate(dx, y0 + len / 2, 0)));
  for (let y = y0 + 0.3; y < y0 + len; y += 0.3) parts.push(new THREE.CylinderGeometry(0.014, 0.014, 0.4, 8).rotateZ(Math.PI / 2).translate(0, y, 0));
  const m = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ color: 0x6a5038, depthTest: false, transparent: true, opacity: 1 })); m.renderOrder = 999; m.frustumCulled = false;
  carryLadder.add(m); carryLadder.position.set(0.04, -0.16, -0.8); carryLadder.rotation.set(-0.06, 0, 0); camera.add(carryLadder); carryLadder.visible = false; vm.ladderMesh = carryLadder; }
const setLadder = (st) => { G.ladder = st; player.carry = st === 'carry'; if (!vm.ready) carryLadder.visible = st === 'carry'; if (st === 'carry') vm.setLadderHold(true); else if (st === 'none' || vm.ladderState() !== 'lean') vm.setLadderHold(false); ext.ladder.group.userData.want = ext.ladder.group.visible = st === 'placed'; ext.stash.userData.ladder.visible = st === 'none'; const i = level.interact.indexOf(ext.stash.userData.take); if (st === 'none') { if (i < 0) level.interact.push(ext.stash.userData.take); } else if (i >= 0) level.interact.splice(i, 1); objectives(); };
// ---- textures on every flat colour (src/texlib.js): the street, the house and the tutorial props now; the GLB props again once they have loaded. ?notex keeps the old flat look (for before/after).
const NOTEX = /[?&]notex/.test(location.search);
const texSkip = (o) => { for (let n = o; n; n = n.parent) { if (n === carryLadder) return false; if (n === camera) return true; } return false; };   // the viewmodel / fallback glove are camera children (left as they are); the shouldered ladder is not
function texPass() { if (NOTEX) return null; return texturize(scene, { skip: texSkip }); }
texPass();
function noEntryHint() {
  if (G.ladderHint || G.phase !== 'street' || tut.on) return; G.ladderHint = true; objectives();
  radio('入口はなし、か……。通りの奥に、使えそうな梯子でもないか探してみろ。', 4200);
}
function takeLadder() {
  G.ladderHint = true; setLadder('carry'); vm.liftLadder(); A.creak(0.3);
  radioNow(['……重いぞ。走るなよ。', 2600], ['煙突掃除屋の梯子か。ありがたく借りていこう。', 3600]);
}
const ladderPlaced = () => { setLadder('placed'); A.creak(0.35); radio('よし。これで屋根にのぼれる。', 2800); };
function placeLadder() { if (vm.ready) vm.leanLadder(ladderPlaced); else ladderPlaced(); }   // lean motion first; the ladder is "placed" at the push's end
let mkFocus = null;
function interact(dt) {
  ray.setFromCamera(_c0, camera);
  // street-side actions only while outside, house actions only while inside (the ray used to reach the curtain hide through the front sash)
  const outside = G.phase !== 'inside', hits = ray.intersectObjects(level.interact, false);
  losRay.setFromCamera(_c0, camera);
  // line of sight: nothing is usable through a wall (the nearest occluder must not sit well in front of the target's face)
  let hit = null; for (let i = 0; i < hits.length; i++) { const ac = hits[i].object.userData.action; if (OUTSIDE_ACTIONS.has(ac) === outside && !blockedBetween(losRay, LOS, hits[i].distance, 0.3)) { hit = hits[i]; break; } }
  let a = hit ? hit.object.userData.action : null;
  if (G.ladder === 'carry' && a !== 'ladder' && a !== 'front_out') a = null;   // shouldered ladder: no hiding, no inspecting
  const press = G.eHeld && !G.ePrev; G.ePrev = G.eHeld;
  let prompt = null, hold = null;
  if (a === 'tree' && !G.tree) { prompt = '<kbd>E</kbd>長押し：ツリーの下にプレゼントを置く'; hold = 'tree'; }
  else if (a === 'ladder_take') {
    if (G.ladder === 'none') { prompt = '<kbd>E</kbd>梯子を肩にかつぐ'; if (press) takeLadder(); }
  } else if (a === 'ladder') {
    if (G.ladder === 'carry') { prompt = '<kbd>E</kbd>梯子を立てかける'; if (press && !vm.locked) placeLadder(); }
    else if (G.ladder === 'placed' && !tut.on) { prompt = '<kbd>E</kbd>梯子をのぼって屋根へ'; if (press) startClimb(); }
  } else if (a === 'hide_barrel') { prompt = '<kbd>E</kbd>樽に隠れる'; if (press) enterHide(tut.barrelHide); }
  else if (a === 'inspect_plate') { prompt = '<kbd>E</kbd>表札を調べる'; if (press) tut.inspect('plate'); }
  else if (a === 'inspect_box') { prompt = G.streetLine ? '郵便受け（記録済み）' : '<kbd>E</kbd>郵便受けを調べる'; if (press && !G.streetLine) tut.inspect('box'); }
  else if (a === 'stocking' && !G.stocking) {
    if (!G.letterRead) { prompt = '<kbd>E</kbd>靴下の手紙を読む'; if (press) { G.letterRead = true; refs.letter.visible = false; readClue(5); } }
    else if (!G.verdict) { prompt = '<kbd>E</kbd>まず帳簿（Tab）で判定しろ'; if (press) { hud.toast('まず帳簿（Tab）で判定しろ。いい子か、悪い子か。', 3000); once('judgeFirst', () => radio('袋を開ける前に、帳簿だ。<b>Tab</b>で判を押せ。', 3600)); } }
    else { prompt = '<kbd>E</kbd>長押し：靴下にプレゼントを入れる'; hold = 'stocking'; }
  } else if (a === 'clue') {
    const id = hit.object.userData.clue; prompt = `<kbd>E</kbd>${hit.object.userData.label}${G.clues[id] ? '（記録済み）' : ''}`; if (press) readClue(id);
  } else if (a === 'hide') {
    const h = hit.object.userData.hide; prompt = `<kbd>E</kbd>${h.label}に隠れる`; if (press) enterHide(h);
  } else if (a === 'pies') {
    const left = refs.pies.filter(p => p.visible).length;
    prompt = left ? '<kbd>E</kbd>ミンスパイを食べる' : 'ミンスパイの皿（空）';
    if (press && left) { refs.pies.find(p => p.visible).visible = false; A.munch(); radio(['……おい。それは「サンタさんへ」だ。……まあ、お前もサンタか。', 'うまいか。……二つ目は食うな。', '全部食ったのか。明日、あの子が皿を見て喜ぶといいな。'][3 - left], 3600); }
  } else if (a === 'milk') {
    prompt = refs.milk.visible ? '<kbd>E</kbd>牛乳を飲む' : null;
    if (press && refs.milk.visible) { refs.milk.visible = false; A.munch(); radio('それは子どもの朝の牛乳だ。……サンタの評判が下がるぞ。', 3400); }
  } else if (a === 'bigdoll') {
    prompt = '<kbd>E</kbd>大きな人形'; if (press) hud.toast(['エミリーと同じ顔をしている。', 'さっきと顔の向きが違う気がする。', '……目が合った。'][Math.min(2, (G.dollVisits || 1) - 1)], 3000);
  } else if (a === 'fireplace') {
    if (G.tree && G.stocking) { prompt = '<kbd>E</kbd>煙突をのぼって帰る'; if (press) finish(); }
    else { prompt = '<kbd>E</kbd>暖炉'; if (press) hud.toast('まだ配り終わっていない。'); }
  } else if (a === 'key') {
    if (level.doors.closet.open && level.doors.closet.t > 0.6 && !G.hasKey && !wallBetween(hit.distance)) { prompt = '<kbd>E</kbd>地下室の鍵を取る'; if (press) takeKey(); }
  } else if (a === 'door' || a === 'closet' || (a === 'cellar' && G.hasKey)) {
    const d = hit.object.userData.door; prompt = d.open ? '<kbd>E</kbd>扉を閉める' : '<kbd>E</kbd>扉を開ける'; if (press) toggleDoor(d, a);
  } else if (a && LOCKED[a]) { prompt = `<kbd>E</kbd>${hit.object.userData.label}`; if (press) { hud.toast(LOCKED[a], 3400); if (a === 'front_out') noEntryHint(); } }
  hud.prompt(prompt); mkFocus = prompt && hit ? hit.object : null; G.hitObj = hit ? hit.object : null;
  if (hold && G.eHeld) {
    G.holdT += dt; hud.ring(G.holdT / 1.2);
    if (G.holdT >= 1.2) {
      G.holdT = 0; hud.ring(0); A.place();
      if (hold === 'tree') {
        G.tree = true; refs.presentTree.visible = true; G.patrolT = 18;
        G.checkpoint = { x: player.pos.x, z: player.pos.z, yaw: player.yaw, hasKey: G.hasKey, cellarOpen: G.cellarOpen };
        radio('よし。次は二階だ。'); radio('階段は<b>三段目と七段目</b>がきしむ。覚えておけ。', 4200);
      } else openSack();   // the stocking is only filled once the sack choice is made (chooseGift)
      vm.completePlace(hold, !((hold === 'tree' || G.tree) && (hold === 'stocking' || G.stocking)));
      objectives();
    }
  } else { G.holdT = 0; hud.ring(0); }
  vm.setDrive(hold && G.eHeld ? hold : null, G.holdT / 1.2); vm.carry = !(G.tree && G.stocking);
  if (!vm.ready) handPresent.visible = !(G.tree && G.stocking) && G.ladder !== 'carry';
}

// ---------- light where the player stands ----------
function lightMul() {
  if (player.hidden) return 0;
  const { x, z, y } = player.pos;
  const room = roomAt(x, z, y);
  if (y > 1.4) return (room === 'landing' ? 0.85 : 1) * (player.crouch ? 0.6 : 1);
  if (room !== 'parlour') return (room === 'hall' || room === 'study' ? 0.7 : 0.9) * (player.crouch ? 0.6 : 1);
  let m = 1;
  if (Math.hypot(x - refs.tx, z - refs.tz) < 2.1) m = 1.5;                // candle-lit tree
  else if (z < 1.3 && x > 0.8 && x < 2.8) m = 1.2;                        // gaslight through the bay window
  else if (Math.hypot(x - 0.9, z - refs.fz) < 1.0) m = 1.1;               // embers
  if (z > 4.78 && x < 3.5) m = 0.5;                                      // behind the settee
  return m * (player.crouch ? 0.6 : 1);
}

// ---------- caught → photo ----------
const photoCam = new THREE.PerspectiveCamera(48, RES_W / RES_H, 0.05, 30);
const flashLight = new THREE.PointLight(0xfff4e0, 0, 9, 1.4); scene.add(flashLight);
function caught() {
  G.state = 'caught_anim'; G.caughtT = 0; G.spotted++;
  player.keys = {}; hud.prompt(null); hud.ring(0);
  A.stopMusic(); A.childCry();
  hud.$('flashLine').textContent = 'サンタさんだ！'; hud.show('flashText');
  post.uniforms.color.value = 0.6;
}
function takePhoto() {
  const head = child.headPos();
  const eye = player.eyePos();
  photoCam.position.set(head.x, head.y + 0.1, head.z);
  avatar.position.set(player.pos.x, player.pos.y - (player.crouch ? 0.55 : 0), player.pos.z);
  avatar.lookAt(head.x, avatar.position.y, head.z);
  // frame Santa from the waist up; step the camera back if she was right under his nose
  const tgt = new THREE.Vector3(avatar.position.x, avatar.position.y + 1.3, avatar.position.z);
  const dir = photoCam.position.clone().sub(tgt); dir.y = 0; const dd = dir.length();
  if (dd < 1.9) { dir.setLength(1.9); photoCam.position.set(tgt.x + dir.x, photoCam.position.y, tgt.z + dir.z); }
  photoCam.lookAt(tgt);
  avatar.visible = true; hand.visible = false; vm.root.visible = false;
  flashLight.position.copy(photoCam.position); flashLight.intensity = 2.2; const hd = child.up ? child.head.parent : child.head; const hv = hd.visible; hd.visible = false;  // keep her own head out of her photograph
  post.uniforms.photo.value = 1; post.uniforms.flash.value = 0.02; post.uniforms.color.value = 0;
  post.render(scene, photoCam);
  const src = post.renderer.domElement;
  const c = document.createElement('canvas'); c.width = 480; c.height = 360;
  const g = c.getContext('2d'); const ks = src.width / RES_W; const cw = RES_H * 4 / 3; g.drawImage(src, (RES_W - cw) / 2 * ks, 0, cw * ks, RES_H * ks, 0, 0, 480, 360);
  G.photoURL = c.toDataURL('image/png');
  avatar.visible = false; hand.visible = !vm.ready; vm.root.visible = vm.ready; flashLight.intensity = 0; post.uniforms.photo.value = 0; hd.visible = hv;
}


// ---------- the roof and the chimney ----------
const ROOF_PATH = [
  { x: 3.3, y: 7.45, z: -0.6, yaw: Math.PI, pitch: 0.05, t: 0 },
  { x: 3.0, y: roofY(0.6) + 1.5, z: 0.6, yaw: Math.PI - 0.3, pitch: 0.12, t: 1.4 },
  { x: 1.8, y: roofY(1.5) + 1.45, z: 1.5, yaw: 2.2, pitch: 0.05, t: 3.6 },
  { x: 1.75, y: roofY(2.3) + 1.45, z: 2.3, yaw: Math.PI / 2 + 0.25, pitch: 0.28, t: 5.8 },
  { x: 1.9, y: RIDGE_Y + 0.13 + 1.6, z: RIDGE_Z, yaw: Math.PI, pitch: 0.03, t: 9.0 },   // up on the ridge: eye 10.1 m, above the neighbours' slopes, so the far town shows to the south, south-west and east
];
const LAD = ext.ladder, L_TOP = { y: 6.3, z: -0.45 }, L_LEN = Math.hypot(L_TOP.y, L_TOP.z - (-1.55)), L_ANG = Math.atan2(L_TOP.z + 1.55, L_TOP.y);
const L_AX = [Math.cos(L_ANG), Math.sin(L_ANG)], L_N = [Math.sin(L_ANG), -Math.cos(L_ANG)];   // (y,z) of the ladder axis and the normal away from the wall
const RUNG = 0.28, CLIMB_S0 = 0.3, CLIMB_S1 = L_LEN - 0.9, CLIMB_V = 0.6;
// the top-hatted stranger, stood in the street below the ladder (only while climbing)
const stranger2 = ext.stranger ? ext.stranger.clone() : null;
if (stranger2) { stranger2.position.set(LAD.x + 1.2, 0, -7.5); stranger2.rotation.y = 0; stranger2.visible = false; scene.add(stranger2); }
function startClimb() {
  if (tut.on) tut.skipAll();
  A.carolVolume(0.15);
  G.state = 'climb'; G.phase = 'street'; G.climbS = CLIMB_S0; G.rung = Math.floor(CLIMB_S0 / RUNG); G.climbBlend = 0; G.climbOver = -1; G.climbMoving = 0;
  G.lookYaw = 0; G.lookPitch = 0; G.climbFrom = { p: camera.position.clone(), yaw: camera.rotation.y, pitch: camera.rotation.x };
  player.keys = {}; hud.prompt(null); objectives(); A.creak(0.4);
  vm.play('climb', { manual: true, hidePresent: true }); vm.setClimb(CLIMB_S0 / RUNG); G.climbing = true;
  vm.climbBegin({ x: LAD.x, z0: -1.55, ax: L_AX, n: L_N }, CLIMB_S0 + 1.25);
  radioQueue.length = 0;
  if (stranger2) stranger2.visible = true;
}
function climbPose(s) {
  const e = s + 1.25;
  return new THREE.Vector3(LAD.x, e * L_AX[0] + L_N[0] * 0.38, -1.55 + e * L_AX[1] + L_N[1] * 0.38);
}
function climbCamera(dt) {
  const k = player.keys;
  if (G.climbOver >= 0) {                                     // over the eaves: eased arc onto the roof
    G.climbOver += dt; const u = Math.min(1, G.climbOver / 1.0), e = u * u * (3 - 2 * u), a = G.climbEnd, b = ROOF_PATH[0];
    camera.position.set(a.p.x + (b.x - a.p.x) * e, a.p.y + (b.y - a.p.y) * e + Math.sin(u * Math.PI) * 0.3, a.p.z + (b.z - a.p.z) * e);
    camera.rotation.set(a.pitch + (b.pitch - a.pitch) * e, a.yaw + (b.yaw - a.yaw) * e, 0, 'YXZ');
    if (u >= 1) startRoof();
    return;
  }
  const up = !!(k.KeyW || k.ArrowUp), down = !!(k.KeyS || k.ArrowDown);
  const dir = up && !down ? 1 : down && !up ? -1 : 0;
  G.climbMoving = dir;
  G.climbS = Math.max(CLIMB_S0, Math.min(CLIMB_S1, G.climbS + dir * CLIMB_V * (dir < 0 ? 0.7 : 1) * dt));
  vm.setClimb(G.climbS / RUNG); vm.climbHeight(G.climbS + 1.25);
  const r = Math.floor(G.climbS / RUNG);
  if (r !== G.rung) { G.rung = r; A.creak(0.12); }
  if (G.climbS > CLIMB_S1 * 0.5) once('climbCreak', () => { A.creak(1.0); radio('下を見るな。', 3000); });
  const camP = climbPose(G.climbS);
  const sway = Math.sin(G.climbS / RUNG * Math.PI);
  camP.x += sway * 0.02 * (r % 2 ? -1 : 1);
  const basePitch = 0.12;
  let pitch = basePitch + G.lookPitch, yaw = Math.PI + G.lookYaw;
  if (G.climbBlend < 1) {                                      // settle onto the ladder from where the player stood
    G.climbBlend = Math.min(1, G.climbBlend + dt / 0.5); const e = G.climbBlend * G.climbBlend * (3 - 2 * G.climbBlend), f = G.climbFrom;
    let dy = Math.PI - f.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    camP.lerpVectors(f.p, camP, e); yaw = f.yaw + dy * e + G.lookYaw; pitch = f.pitch + (basePitch - f.pitch) * e + G.lookPitch;
  }
  camera.position.copy(camP);
  camera.rotation.set(pitch, yaw, sway * 0.012 * (r % 2 ? -1 : 1), 'YXZ');
  if (pitch < -0.6) once('climbLook', () => radio('……見るなと言っただろう。', 3200));
  post.uniforms.fade.value = 0;
  hud.prompt('<kbd>W</kbd> のぼる　<kbd>S</kbd> おりる');
  if (G.climbS >= CLIMB_S1 - 1e-4) { vm.climbRelease(); G.climbOver = 0; G.climbEnd = { p: camera.position.clone(), yaw: camera.rotation.y, pitch: camera.rotation.x }; hud.prompt(null); A.creak(0.5); }
}
function startRoof() {
  A.carolVolume(0.15);
  G.state = 'roof'; G.phase = 'roof'; G.roofT = 0; G.roofFree = false; G.lookYaw = 0; G.lookPitch = 0; G.stepT = 0;
  player.keys = {}; hud.prompt(null); objectives();
  if (G.climbing) { G.climbing = false; vm.stop(); }
  if (stranger2) stranger2.visible = false;
  post.uniforms.fade.value = 0;
  radioQueue.length = 0;
  radio('梯子は気に入ったか。屋根の上は滑るぞ。', 3000);
  setTimeout(() => radio('見ろ。ロンドン中の煙突だ。今夜はぜんぶ回る。', 3400), 2600);
}
function roofCamera(dt) {
  G.roofT += dt; hud.prompt(null);
  const k = G.roofT;
  post.uniforms.fade.value = 0;
  const P = ROOF_PATH; let i = 0; while (i < P.length - 2 && k > P[i + 1].t) i++;
  const a = P[i], b = P[i + 1]; const u = Math.max(0, Math.min(1, (k - a.t) / (b.t - a.t))); const e = u * u * (3 - 2 * u);
  const lerp = (p, q) => p + (q - p) * e;
  const bob = k > 0 && k < P[P.length - 1].t ? Math.sin(k * 7) * 0.025 : 0;
  camera.position.set(lerp(a.x, b.x), lerp(a.y, b.y) + bob, lerp(a.z, b.z));
  camera.rotation.set(lerp(a.pitch, b.pitch) + G.lookPitch, lerp(a.yaw, b.yaw) + G.lookYaw, 0, 'YXZ');
  G.stepT -= dt; if (k > 0.2 && k < P[P.length - 1].t && G.stepT < 0) { G.stepT = 0.45; A.slateStep(); }
  const atChimney = k >= P[P.length - 1].t; G.roofFree = atChimney;   // on the ridge the head turns all the way round (the camera itself stays on the rails: no way off the roof)
  if (k >= P[P.length - 2].t) once('chimney', () => radio('そこだ。28番地の煙突。暖炉の火は落としてある。……降りろ。', 4000));
  if (atChimney) {
    hud.prompt('<kbd>E</kbd>煙突に入る');
    if (G.eHeld && !G.ePrev) { G.state = 'descend'; G.descT = 0; hud.prompt(null); A.scrape(); A.wind(false); }
  }
  G.ePrev = G.eHeld;
}
function descend(dt) {
  G.descT += dt;
  const d = G.descT;
  if (d < 0.8) { const k = Math.min(1, dt * 4); camera.position.x += (CHIMNEY.x + 0.1 - camera.position.x) * k; camera.position.y += (roofY(CHIMNEY.z) + 3.2 - camera.position.y) * k; camera.position.z += (CHIMNEY.z - camera.position.z) * k; camera.rotation.x += (-1.45 - camera.rotation.x) * k; }
  post.uniforms.fade.value = Math.min(1, d / 0.6);
  if (d > 2.2 && !G.inside) {
    G.inside = true; G.phase = 'inside'; scene.fog = fogIn; post.uniforms.mist.value = 0; GI.uGiOn.value = 1; lights.amb.intensity = 0.9; lights.study.intensity = 5.0; lights.study.userData.i0 = 5.0; interior.visible = true; puddles.mesh.visible = false; ext.snow.visible = false; A.carolStop();
    resetWorld(false); objectives(); G.state = 'play'; radioQueue.length = 0; vm.stop();
    radio('……抜けたな。ここからが本番だ。', 3000);
    radio('いいか。絶対に、子どもに<b>見られるな</b>。');
    radio('プレゼントは二つ。ツリーの下と、二階の子ども部屋の靴下だ。', 4200);
    radio('明るい所ほど見つかりやすい。しゃがめ（C）。足音も消える。', 4200);
    radio('走るなよ。ローブの鈴が鳴る。');
  }
}

// ---------- ending ----------
function finish() {
  G.piesEaten = 3 - refs.pies.filter(p => p.visible).length;   // counted now: the epilogue hides far-room meshes
  G.state = 'ending'; G.endT = 0; player.keys = {}; hud.prompt(null);
  vm.play('climb', { loop: true, hidePresent: true });
  if (document.exitPointerLock) document.exitPointerLock();
  A.stopMusic();
}
const EPI = {
  rag: { mark: '◎', name: '手編みの布人形', note: '子どもの怖がりを見抜いた。……悪くない。', cam: 'front',
    caps: [[1.5, 'クリスマスの朝。'], [5.5, 'エミリーは、布の人形を抱きしめて離さない。'], [10, '母親は、割れた花瓶のあとに座っている猫を見つけた。']], radio: [7, '……悪くない判断だ、新人。'], end: 13 },
  book: { mark: '○', name: '絵本', note: '無難。可もなく、不可もなく。', cam: 'front',
    caps: [[1.5, 'クリスマスの朝。'], [5.5, 'エミリーは、静かに絵本を読んでいる。'], [10, 'ページをめくる音だけが、部屋に聞こえる。']], radio: [7, '無難だな。帳簿の最後の行、読んだか？'], end: 13 },
  porcelain: { mark: '△', name: '陶器の人形', note: '棚の人形と同じ顔を、もう一体。……何を見ていた？', cam: 'back',
    caps: [[1.5, 'クリスマスの朝。'], [5.5, '新しい人形は、棚の人形たちの隣に並べられた。'], [10, '……全員の顔が、窓のほうを向いている。']], radio: [15, '……次へ行くぞ。'], end: 18 },
  rod: { mark: '—', name: '小枝のむち', note: '悪い子と決めつけた。あの子の帳簿は、そう書いていたか？', cam: 'front',
    caps: [[1.5, 'クリスマスの朝。'], [5.5, 'エミリーは、小枝のむちを見つけると、そっとベッドの下に隠した。'], [10, '猫が、割れた花瓶のにおいを嗅いでいる。']], radio: [7, '……帳簿をちゃんと読め。'], end: 13 },
  coal: { mark: '—', name: '石炭', note: '帳簿を読まなかったな。あの子は泣いていた。', cam: 'front',
    caps: [[1.5, 'クリスマスの朝。'], [5.5, 'エミリーは、石炭を抱えて泣いている。'], [10, '猫が、割れた花瓶のそばを通り過ぎていく。']], radio: [7, '帳簿をちゃんと読め。'], end: 13 },
};
const _ep = { saved: null };
function startEpilogue() {
  const v = EPI[G.gift] || EPI.book; G.epV = v; G.state = 'epilogue'; G.epT = 0; G.epCap = -1; G.epRadio = false; G.epOut = -1; radioQueue.length = 0; radioBusy = 0;
  hud.show('ending', false); hud.show('hud'); hud.$('hud').classList.add('epi'); hud.show('epilogue'); hud.$('epGo').hidden = true; hud.$('epCap').classList.remove('on'); hud.prompt(null);
  if (!_ep.saved) _ep.saved = { bg: scene.background.getHex(), fog: fogIn.color.getHex(), near: fogIn.near, far: fogIn.far, amb: lights.amb.color.getHex(), ambI: lights.amb.intensity, moon: moon.color.getHex(), sky: skyFill.color.getHex(), glass: refs.glassMats.map(m => m.opacity) };
  scene.background.set(0xdcd0b8); fogIn.color.set(0xd6c8a8); fogIn.near = 6; fogIn.far = 34; lights.amb.color.set(0xffe4b8); lights.amb.intensity = 1.7; moon.color.set(0xffd8a0); skyFill.color.set(0xffe8c8);
  refs.glassMats.forEach(m => { m.opacity = 0.1; });
  { // draw-call budget: only the room seen through the window keeps its separate meshes (baked merges stay)
    interior.updateMatrixWorld(true); const bb = new THREE.Box3(), keep = v.cam === 'front' ? new THREE.Box3(new THREE.Vector3(-0.5, 2.6, -0.5), new THREE.Vector3(4.6, 7, 5.8)) : new THREE.Box3(new THREE.Vector3(-0.5, 2.6, 5.2), new THREE.Vector3(4.6, 7, 11.5));
    _ep.hidden = []; interior.traverse(o => { if ((o.isMesh || o.isSprite) && !o.isInstancedMesh && !o.isSkinnedMesh && o.visible && o.name !== 'baked' && o.frustumCulled) { bb.setFromObject(o); if (!bb.isEmpty() && !bb.intersectsBox(keep)) { o.visible = false; _ep.hidden.push(o); } } });
  }
  for (const k in lights) { const l = lights[k]; if (l.isLight && l.castShadow) l.shadow.autoUpdate = false; }   // the shadow maps keep their last content: no cube-map re-render in the epilogue (draw-call budget)
  A.musicBox(0, 1); A.musicLevel(0.4);   // the music box keeps playing under every ending
}
function epilogueRestore() {
  if (_ep.hidden) { _ep.hidden.forEach(o => { o.visible = true; }); _ep.hidden = null; }
  const sv = _ep.saved; if (sv) for (const k in lights) { const l = lights[k]; if (l.isLight && l.castShadow) { l.shadow.autoUpdate = true; l.shadow.needsUpdate = true; } }
  hud.$('hud').classList.remove('epi'); hud.show('epilogue', false); hud.$('obj').hidden = false; if (!sv) return;
  scene.background.set(sv.bg); fogIn.color.set(sv.fog); fogIn.near = sv.near; fogIn.far = sv.far; lights.amb.color.set(sv.amb); lights.amb.intensity = sv.ambI; moon.color.set(sv.moon); skyFill.color.set(sv.sky);
  refs.glassMats.forEach((m, i) => { m.opacity = sv.glass[i]; }); _ep.saved = null;
}
const _lk = new THREE.Vector3();
function epilogueFrame(dt) {
  const v = G.epV; G.epT += dt; const t = G.epT, u = Math.min(1, t / v.end), e = u * u * (3 - 2 * u);
  const L0 = v.cam === 'front' ? [2.2, FL2 + 1.5, -3.6, 1.9, FL2 + 1.45, -2.6, 1.3, FL2 + 1.15, 2.0] : [2.9, FL2 + 1.5, 13.4, 2.5, FL2 + 1.45, 12.3, 0.5, FL2 + 1.15, 8.0];
  camera.position.set(L0[0] + (L0[3] - L0[0]) * e, L0[1] + (L0[4] - L0[1]) * e, L0[2] + (L0[5] - L0[2]) * e); _lk.set(L0[6], L0[7], L0[8]); camera.lookAt(_lk);
  if (v.cam === 'back') for (let i = 0; i < refs.dollHeads.length; i++) { const h = refs.dollHeads[i], tg = Math.atan2(2.1 - h.position.x, 11.2 - h.position.z); let d = tg - h.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); h.rotation.y += d * Math.min(1, dt * (0.35 + i * 0.05)); }
  const ci = v.caps.reduce((a, c, i) => (t >= c[0] ? i : a), -1);
  if (ci !== G.epCap) { G.epCap = ci; const el = hud.$('epCap'); el.textContent = ci >= 0 ? v.caps[ci][1] : ''; el.classList.toggle('on', ci >= 0); }
  if (!G.epRadio && t >= v.radio[0]) { G.epRadio = true; radio(v.radio[1], 4200); }
  radioBusy -= dt; if (radioBusy <= 0 && radioQueue.length) { const [txt, ms] = radioQueue.shift(); hud.say('先輩', txt, ms); A.radioBlip(); A.tubeVoice(txt.length); radioBusy = ms / 1000 + 0.3; }
  if (G.epOut < 0) { post.uniforms.fade.value = Math.max(0, 1 - t / 1.6); if (t >= v.end - 1 && hud.$('epGo').hidden) hud.$('epGo').hidden = false; }
  else { G.epOut += dt; post.uniforms.fade.value = Math.min(1, G.epOut / 1.0); if (G.epOut >= 1.0) { G.state = 'ending'; G.endT = 9; hud.$('hud').classList.remove('epi'); hud.show('hud', false); hud.show('epilogue', false); endingCard(2); } }
}
hud.$('btnEpilogue').addEventListener('click', () => { if (G.state === 'epilogue' && G.epOut < 0) { G.epOut = 0; hud.$('epGo').hidden = true; hud.$('epCap').classList.remove('on'); } });
function endingCard(step) {
  const el = hud.$('endInner');
  if (step === 1) {
    el.innerHTML = `<div class="mute">煙突をのぼって、屋根の上へ。袋の底に、入れた覚えのない手紙が一枚。</div>
      <div class="letter">ことしは<br>サンタさんが　ほしい<small>エミリー</small></div>
      <div class="sub" style="position:static;transform:none"><span class="who">先輩</span>……おい、新入り。その手紙はなんだ。</div>
      ${hud.btn('次へ', 'Continue', 'primary', 'btnEnd1')}`;
    hud.show('ending'); hud.show('hud', false);
    hud.$('btnEnd1').addEventListener('click', () => startEpilogue());
  } else {
    const m = Math.floor(G.playT / 60), s = Math.floor(G.playT % 60), v = EPI[G.gift] || EPI.book, vok = G.verdict ? (G.verdict === 'good' ? '○' : '×') : '—';
    el.innerHTML = `<div class="paper scorepaper"><div class="ph"><span class="pt">配達記録</span><span class="pc">28, Whitechapel</span></div>
      <div class="pe">The Mentor's Ledger &nbsp;·&nbsp; 24th Dec. 1888</div>
      <div class="judge"><div class="jt"><b>${G.verdict ? '「' + VERDICT[G.verdict] + '」と判定' : '判定なし'}　＋　${v.name}</b>${v.note}</div>
        <div class="marks"><div class="mk2"><span>判定</span><div class="mark" id="scoreVerdict">${vok}</div></div><div class="mk2"><span>贈り物</span><div class="mark" id="scoreMark">${G.gift ? v.mark : '—'}</div></div></div></div>
      <div class="row2"><span>手がかり</span><span>${G.ledger.length} / ${N_CLUES}</span><span>読み解き</span><span>${readScore()} / ${N_CLUES}</span><span>見つかった回数</span><span>${G.spotted}</span><span>食べたミンスパイ</span><span>${G.piesEaten || 0} / 3</span><span>かかった時間</span><span>${m}′ ${String(s).padStart(2, '0')}″</span></div>
      <div class="mentor">先輩「${MENTOR(readScore())}」</div></div>
      <div class="tease">次の家へ……（つづく）</div>
      <div class="mute" style="max-width:440px">完全版（2軒）は 12月20日、itch.io で公開予定です。</div>
      <div class="row">${hud.btn('もう一度遊ぶ', 'Play Again', 'primary', 'btnAgain')}</div>
      <div class="mute" style="font-size:11px;max-width:520px;line-height:1.6">3D models: “Victorian Lounge Sofa” by Jamie McFarlane ・ “Victorian Armchair” by Graham ・ “Grandfather Clock” by Lyskilde ・ “Antique Wooden Wardrobe” by Kuutti Siitonen ・ “Victorian Bed” by Abdullah Mohammed ・ “Victorian Dining Chair” by Jamie McFarlane — CC BY 4.0, via Sketchfab. Other models made for this game in Blender.</div>`;
    hud.show('ending');
    hud.$('btnAgain').addEventListener('click', () => location.reload());
  }
}

// ---------- hiding (wardrobe, clock case, curtain, pantry, toy chest) ----------
const HIDE_QUIP = { curtain: 'カーテンの裏か。……足が見えてるぞ。', clock: '柱時計の中か。古典的だな。', wardrobe: '衣装だんすか。定番だな。息を殺せ。', pantry: '食料棚か。腹が減っても食うなよ。', chest: 'おもちゃ箱……お前、意外と入るんだな。', barrel: '樽の中か。臭うが我慢しろ。息を殺せ。' };
const SLIT_FRAME = 'linear-gradient(90deg,#000 0,#000 34%,transparent 44%,transparent 56%,#000 66%,#000 100%)';
// the barrel: a wide gap between the staves, dark edges only framing the lane
const BARREL_FRAME = 'linear-gradient(0deg,#000 0,rgba(0,0,0,.55) 9%,transparent 22%,transparent 78%,rgba(0,0,0,.55) 91%,#000 100%),linear-gradient(90deg,#000 0,#000 16%,rgba(0,0,0,.5) 24%,transparent 32%,transparent 68%,rgba(0,0,0,.5) 76%,#000 84%,#000 100%)';
function enterHide(h) {
  G.hide = h; G.hideIn = { x: player.pos.x, z: player.pos.z, y: player.pos.y }; player.hidden = true; player.keys = {};
  vm.play(h.id === 'curtain' ? 'hidePush' : 'hideGrab');
  player.yaw = h.yaw; player.pitch = 0; hud.show('hideFrame'); A.creak(0.3);
  if (h.id === 'barrel') { tut.barrelInside(true); hud.$('hideFrame').style.background = BARREL_FRAME; }
  once('hide_' + h.id, () => radio(HIDE_QUIP[h.id], 3000));
}
function leaveHide(silent) {
  const h = G.hide; G.hide = null; player.hidden = false; hud.show('hideFrame', false); tut.barrelInside(false); hud.$('hideFrame').style.background = SLIT_FRAME;
  if (!silent && h) { vm.play(h.id === 'curtain' ? 'hideOutPush' : 'hideOutGrab'); player.place(h.exit.x, h.exit.z, h.yaw, h.y > 1.4 || h.y > 1.0 ? FL2 : 0); A.creak(0.3); }
}
function hideView() {
  const h = G.hide;
  camera.position.set(h.x, h.y + (h.id === 'chest' ? 0.95 : 1.35), h.z);
  hud.prompt('<kbd>E</kbd>出る');
  if (G.eHeld && !G.ePrev) leaveHide(false);
  G.ePrev = G.eHeld;
}

// ---------- callbacks from the child ----------
const SLEEP_TALK = ['むにゃ……サンタさん……つかまえた……', '……くつした……いちばん……おおきいの……', '……いっしょに……あそぼ……ずっと……', '……あたらしい……おにんぎょう……'];
child.onTalk = () => { if (G.phase === 'inside' && roomAt(player.pos.x, player.pos.z, player.pos.y) === 'parlour') hud.say('エミリー（寝言）', SLEEP_TALK[Math.floor(Math.random() * SLEEP_TALK.length)], 3000, true); };
child.onDoor = (d) => { const mx = d.hx + d.ux * d.w / 2, mz = d.hz + d.uz * d.w / 2, dd = Math.hypot(mx - player.pos.x, mz - player.pos.z) * (Math.abs((d.def.fl ? FL2 : 0) - player.pos.y) > 1.5 ? 2 : 1); if (G.phase === 'inside') A.creak(Math.min(0.9, 1.2 / (1 + dd * 0.6))); };
child.onGetUp = () => { A.creak(0.8); radio(G.said.getup ? '起きたぞ！ 隠れろ！' : 'まずい、起きたぞ！ どこかに隠れろ！ 衣装だんすでも、ベッドの下でもいい！', 3600); G.said.getup = true; };
child.onBack = () => { radio(['……戻ったな。心臓に悪い。', '寝たか。……今のうちだ。', 'よし、ソファに戻った。'][child.stirs % 3], 2800); };
child.onStir = () => { if (child.stirs === 1) radio('……待て。動くな。寝返りだ。', 3000); };

// ---------- loop ----------
const flick = (t, k) => Math.sin(t * k) * 0.5 + Math.sin(t * k * 2.37 + 1.3) * 0.3 + Math.sin(t * k * 5.1) * 0.2;
let last = performance.now();
// draw-call budget: small interior props (< 1.3 m, e.g. mantel clutter, candle, the armchair) no longer render into the two shadow-casting point lights' cube faces (their shadows are invisible at this size)
propsLoaded.then(() => interior.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && o.castShadow && Math.max(...new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).toArray()) < 1.3) o.castShadow = false; }));
function frame(now) {
  requestAnimationFrame(frame);
  if (G.state === 'paused') { if (_pauseRedraw <= 0) { pauseTick(Math.min(0.1, (now - last) / 1000)); last = now; return; } _pauseRedraw--; }   // paused: the last frame stays on screen
  const dt = Math.min(0.05, (now - last) / 1000); last = now; G.t += dt;
  const t = G.t;
  // flicker
  lights.fire.intensity = 7.5 + flick(t, 7) * 1.6; lights.tree.intensity = 6 + flick(t, 9) * 0.6; lights.nursery.intensity = 2.4 + flick(t, 6) * 0.4;
  refs.embers.material.color.setHSL(0.05, 1, 0.45 + flick(t, 5) * 0.06);
  { // phase culling: house geometry and its lights only while inside / descending
    const inHouse = G.phase === 'inside' || G.state === 'descend';
    // A1: interior culled while outside, except when the facade is close (<8 m) and in view, so the front sashes show the room behind them
    let near = false;
    if (!inHouse) {
      const cx = camera.position.x, cz = camera.position.z, dx = Math.max(0.05 - cx, 0, cx - 11.5), dz = Math.max(0.3 - cz, 0, cz - 11.5);
      if (dx * dx + dz * dz < 64) { _fr.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); near = _fr.intersectsBox(_hb); }
    }
    // near-only mode: just the ground-floor front room shell (meshes with z < NEAR_Z) so the sash shows curtains/lamp/back wall without paying for the whole house
    const frontOnly = !inHouse && near && !(player.pos.x > -0.5 && player.pos.x < 11.5 && player.pos.z > -0.3 && player.pos.z < 11.5);
    if (frontOnly !== _frontMode) {
      if (!_far) { _far = []; const bb = new THREE.Box3(), add = (o) => { if (!o.visible) return; bb.setFromObject(o); if (!(bb.min.z < (bb.min.y > 2.8 ? 1.6 : NEAR_Z) && bb.min.x < 4.7 && bb.max.y < 6.2)) _far.push(o); };
        interior.children.forEach(c => { if (c === level.root) c.children.forEach(add); else add(c); }); }
      _far.forEach(o => { o.visible = !frontOnly; }); _frontMode = frontOnly;
    }
    if (inHouse !== _inShadow) { _inShadow = inHouse; for (const k in lights) { const l = lights[k]; if (l.isLight && l.castShadow) { l.shadow.autoUpdate = inHouse; l.shadow.needsUpdate = inHouse; } } }   // outside the house the (zero-intensity) shadow lights stop re-rendering shadow maps
    interior.visible = inHouse || near || (player.pos.x > -0.5 && player.pos.x < 11.5 && player.pos.z > -0.3 && player.pos.z < 11.5);
    for (const k in lights) { const l = lights[k]; if (k === 'amb' || !l.isLight) continue; if (l.userData.i0 === undefined) l.userData.i0 = l.intensity; if (!inHouse) l.intensity = 0; else if (k !== 'fire' && k !== 'tree' && k !== 'nursery') l.intensity = l.userData.i0; }
  }
  for (const k in level.doors) level.doors[k].update(dt);
  refs.cellarGlow.visible = level.doors.cellar.t > 0.15; refs.cellarGlow.material.opacity = 0.9 + flick(t, 8) * 0.3;
  for (let i = 0; i < refs.candleFlames.length; i++) refs.candleFlames[i].scale.y = 1 + Math.sin(t * 13 + i) * 0.3;

  player.locked = vm.locked;
  if (G.state === 'play') {
    G.playT += dt;
    lockTick(dt);
    player.update(dt, true);
    for (const e of player.events) {
      if (e.kind === 'bells') { A.bells(1); once('bells', () => radio('鈴を鳴らすな、馬鹿者！', 2600)); }
      else if (e.kind === 'creak') A.creak(e.loud * 1.6);
      else { A.step(e.kind); if (G.phase !== 'inside' && e.kind !== 'stair' && puddleAt(e.x ?? player.pos.x, e.z ?? player.pos.z) > 0.5) A.splash(e.kind === 'crouch' ? 0.4 : e.kind === 'run' ? 1.2 : 0.8); }
      if (G.phase === 'inside') { if (e.y > 1.4 && Math.hypot(e.x - 6.75, e.z - 1.85) < 2.5) e.loud *= 0.4; child.hear(e); } G.noiseHud = Math.max(G.noiseHud, e.loud * (e.kind === 'creak' ? 1.5 : 2.2));
    }
    G.noiseHud = Math.max(0, G.noiseHud - dt * 1.2); hud.noise(G.noiseHud);
    if (!G.hide && !G.openLock) interact(dt);
    if (G.phase === 'inside' && child.update(dt, player, lightMul(), t)) caught();   // Emily only lives while you are in the house: no stirring, waking or voice from the street
    if (G.phase === 'street') {
      G.hoofT -= dt; if (G.hoofT < 0) { G.hoofT = 22 + Math.random() * 15; A.hooves(); }
      // muffled singing from the public house
      const dp = Math.hypot(player.pos.x - ext.pub.x, player.pos.z - ext.pub.z);
      A.carolVolume(Math.max(0.03, Math.min(0.55, 0.7 - dp / 16)));
      // the man in the top hat at the end of the lane: gone when you look for him again
      const S = ext.stranger;
      if (S.visible && player.pos.x > 10.5) {
        S.visible = false; A.stranger();
        once('stranger', () => radio('……今の男、見たか？　いや、いい。仕事に戻れ。', 3400));
      }
    }
    hud.eye(child.gauge, (child.state === 'awake' && player.pos.y < 1.4) || child.up);
    post.uniforms.danger.value = Math.min(1, child.gauge);
    // nursery dolls turn their heads
    const room = roomAt(player.pos.x, player.pos.z, player.pos.y);
    if (room === 'nursery') once('nursery', () => radio('子ども部屋だ。靴下は暖炉の上だな。', 3000));
    const inN = room === 'playroom';
    if (inN) once('playroom', () => radio('……人形が多いな。全部こっちを見てないか？', 3200));
    // the big doll in the chair: a different pose every time you come back
    if (inN && !G.inPlay) { G.dollVisits = (G.dollVisits || 0) + 1; refs.bigHead.rotation.set([0, 0.4, -0.3, 0.2][G.dollVisits % 4], Math.PI + [0, 0.9, -0.8, 2.6][G.dollVisits % 4], [0, 0.5, -0.4, 0][G.dollVisits % 4]); }
    G.inPlay = inN;
    // Emily's scripted walk: some time after the first present she goes upstairs to check her stocking
    if (G.patrolT > 0 && child.state === 'sleep') { G.patrolT -= dt; if (G.patrolT <= 0) { G.patrolDone = true; child.patrol('n_stock'); } }
    if (G.hide) hideView(dt);
    if (G.phase === 'street' && tut.on && !G.openLock) tut.update(dt);
    if (G.phase === 'street' && !tut.on && !G.ladderHint && G.ladder === 'none' && player.pos.x > 1.5 && player.pos.x < 10 && player.pos.z > -3.5) { G.arriveT = (G.arriveT || 0) + dt; if (G.arriveT > 2.5) noEntryHint(); }
    for (let i = 0; i < refs.dollHeads.length; i++) {
      const h = refs.dollHeads[i], target = inN ? Math.atan2(player.pos.x - h.position.x, player.pos.z - h.position.z) : Math.PI / 2;
      h.rotation.y += (target - h.rotation.y) * Math.min(1, dt * (0.6 + i * 0.15));
    }
    // ambience
    const inParlour = room === 'parlour';
    G.crackT -= dt; if (G.crackT < 0) { G.crackT = 0.08 + Math.random() * 0.4; A.crackle(inParlour ? 1 : 0.25); }
    G.breathT -= dt; if (G.breathT < 0) { G.breathT = 3.4; const d = Math.hypot(player.pos.x - 6.75, player.pos.z - 1.85); if (player.pos.y > 1.4 && d < 4.5) { A.snore(Math.max(0.15, 1 - d / 4.5)); if (d < 2.5) once('snore', () => radio('……親父さんのいびき、でかいな。この辺りなら足音も紛れる。', 3600)); } }
    const tense = G.phase !== 'inside' ? 0 : child.gauge > 0.02 ? 1 : child.up ? 0.75 : (child.state === 'awake' && inParlour ? 0.6 : 0);
    G.heartT -= dt; if (G.heartT < 0) { G.heartT = tense > 0.9 ? 0.45 : 0.8; A.heartbeat(tense); }
    // radio queue
    radioBusy -= dt;
    if (radioBusy <= 0 && radioQueue.length) { const [txt, ms] = radioQueue.shift(); hud.say('先輩', txt, ms); A.radioBlip(); A.tubeVoice(txt.length); radioBusy = ms / 1000 + 0.3; }
    // fade the photo flash back
    post.uniforms.flash.value = Math.max(0, post.uniforms.flash.value - dt * 2);
  } else if (G.state === 'climb' || G.state === 'roof') {
    if (G.state === 'climb') climbCamera(dt); else roofCamera(dt);
    radioBusy -= dt;
    if (radioBusy <= 0 && radioQueue.length) { const [txt, ms] = radioQueue.shift(); hud.say('先輩', txt, ms); A.radioBlip(); A.tubeVoice(txt.length); radioBusy = ms / 1000 + 0.3; }
  } else if (G.state === 'descend') {
    descend(dt);
  } else if (G.state === 'caught_anim') {
    G.caughtT += dt;
    // turn to face her
    const h = child.headPos(), e = player.eyePos();
    const yaw = Math.atan2(-(h.x - e.x), -(h.z - e.z)), pitch = Math.atan2(h.y - e.y, Math.hypot(h.x - e.x, h.z - e.z));
    player.yaw += (yaw - player.yaw) * Math.min(1, dt * 6); player.pitch += (pitch - player.pitch) * Math.min(1, dt * 6);
    player.update(dt, false);
    if (child.up) child.faceTo(e.x, e.z);
    else { child.targetYaw = Math.atan2(-(e.x - h.x), -(e.z - h.z)); child.yaw += (child.targetYaw - child.yaw) * Math.min(1, dt * 6); child.head.rotation.set(0.15, child.yaw, 0, 'YXZ'); }
    if (G.caughtT > 0.95 && !G.photoTaken) { G.photoTaken = true; A.shutter(); takePhoto(); post.uniforms.flash.value = 1; }
    post.uniforms.flash.value = Math.max(0, post.uniforms.flash.value - dt * 1.4);
    if (G.caughtT > 1.9) {
      G.photoTaken = false; G.state = 'caught'; hud.show('flashText', false); hud.show('hud', false);
      hud.$('photoImg').src = G.photoURL; hud.$('photoCap').textContent = 'Father Christmas, found. — 24th Dec. 1888';
      hud.$('caughtLine').textContent = 'みつけた';
      hud.$('retryNote').textContent = G.checkpoint ? 'チェックポイント（最後に置いたプレゼント）からやり直します' : '暖炉からやり直します';
      hud.show('caught'); A.jingle(1);
      if (document.exitPointerLock) document.exitPointerLock();
    }
  } else if (G.state === 'tutfail') {
    player.update(dt, false); if (G.hide) hideView(dt); tut.failFrame(dt);
  } else if (G.state === 'ledger' || G.state === 'sack' || G.state === 'note') {
    radioBusy -= dt;
    if (radioBusy <= 0 && radioQueue.length) { const [txt, ms] = radioQueue.shift(); hud.say('先輩', txt, ms); A.radioBlip(); A.tubeVoice(txt.length); radioBusy = ms / 1000 + 0.3; }
  } else if (G.state === 'epilogue') {
    epilogueFrame(dt);
  } else if (G.state === 'ending') {
    G.endT += dt; post.uniforms.fade.value = Math.min(1, G.endT / 1.2);
    player.update(dt, false);
    if (G.endT > 1.4 && !G.endShown) { G.endShown = true; endingCard(1); }
  }

  if (G.hide || G.state !== 'play') vm.setDrive(null, 0);
  vm.update(dt, { speed: G.state === 'play' ? player.speed : 0, crouch: player.crouch, y: player.pos.y });
  vm.root.visible = vm.ready && !vm.climbing() && G.state !== 'title' && G.state !== 'opening' && G.state !== 'epilogue' && !avatar.visible;
  if (!vm.ready) { carryLadder.visible = G.ladder === 'carry'; carryLadder.position.set(0.04, -0.16, -0.8); carryLadder.rotation.set(-0.06, 0, 0); }   // fallback hand: the ladder just sits at waist height
  hand.visible = !vm.ready && !['title', 'opening', 'roof', 'climb', 'descend', 'epilogue'].includes(G.state) && !avatar.visible;
  if (G.state === 'opening') {   // the first-person hand rises into view during the landing
    const k = opening.hand; vm.root.visible = vm.ready && k > 0.01; vm.root.position.y = -(1 - k) * 0.5; hand.visible = !vm.ready && k > 0.01; hand.position.y = -0.30 - (1 - k) * 0.5;
  }
  const _lift = G.state === 'opening' ? opening.lift : 0;   // roofs / facades seen from above are lifted out of the black (light intensities only: no program change)
  moon.intensity = _lift * 2.2 + (G.state === 'epilogue' ? 1.9 : G.phase === 'inside' ? 0 : (G.phase === 'roof' ? 3.2 : 2.4));
  skyFill.intensity = _lift * 2.4 + (G.state === 'epilogue' ? 1.0 : G.phase === 'inside' ? 0 : 1.2);
  if (G.state === 'opening') post.uniforms.exposure.value = 1.5 + opening.exposure;   // exact (no lag): the handover frame has the normal grade
  else post.uniforms.exposure.value += ((G.state === 'epilogue' ? 1.45 : G.phase === 'inside' ? 1.28 : 1.5) + (G.state === 'opening' ? opening.exposure : 0) - post.uniforms.exposure.value) * Math.min(1, dt * 3);
  if (G.state === 'title') {
    // cinematic flythrough of the real scene behind the title card (src/flythrough.js)
    fly.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (G.commence) { G.commence.t += dt; if (G.commence.t >= 0.85) startGame(); }
    post.uniforms.fade.value = Math.max(fly.update(dt), G.commence ? Math.min(1, G.commence.t / 0.8) : 0);
    dread.update(dt, fly);
  }
  if (G.state === 'opening') opening.update(dt);
  if (G.phase !== 'inside' && ext.snow.visible) ext.snow.update(dt, camera.position.x, camera.position.y, camera.position.z, t, camera);
  if (G.state === 'play' && (G.phase === 'inside' || G.fadeIn)) { post.uniforms.fade.value = Math.max(0, post.uniforms.fade.value - dt * (G.fadeIn ? 1.2 : 1.5)); if (post.uniforms.fade.value <= 0) G.fadeIn = false; }
  A.voiceUpdate(dt, child, player, camera, G.phase === 'inside' && (G.state === 'play' || G.state === 'caught_anim'));
  autoTune(dt, G.state === 'play');
  post.uniforms.time.value = t; puddles.update(t, scene.fog);
  LS.update(t);   // the one per-lamp factor (looks only): glass, halo, pool, PointLights, post glow slots
  if (G.state === 'opening' && opening.active && !opening.reduced) { city.opT = opening.t; city.opS = opening.prog.trainS(opening.t); } else { city.opT = city.opS = null; }   // the express on the viaduct is a function of the opening time (src/opentrain.js)
  archTrain.update(dt, player, G.state === 'play' && G.phase === 'street', tutOn() ? tut.step : 0);
  updateZones(); city.update(camera, t, _lift, post.uniforms.exposure.value);
  updateSleighVis();
  if (G.state === 'title') dread.afterZones();
  LS.syncSlots(post.uniforms.lampPos.value, flakeLamps.value);
  mk.update(dt, G.state === 'play' && !G.hide && !G.openLock, mkFocus);
  post.render(scene, camera);
}
requestAnimationFrame(frame);


// ---------- shader prewarm ----------
// Every program the game can ask for is built once, behind the title screen, so nothing compiles mid-play. A program's key depends on:
// the light count (kept constant: lights are never hidden, only dimmed -- Emily's candle lives at the scene root), scene.fog type (street / house),
// shadowMap enabled + type (the three quality levels), receiveShadow and the material itself. So: every (quality level x fog) is rendered once with
// everything visible (also fills the shadow-depth programs and the post/SMAA passes), then the real state is put back.
puddles.collectLights(scene);   // same light set in the puddle-reflection pass as in the main pass (one render state, no lights-version churn)
// run fn() with the whole scene temporarily visible / un-culled, the given quality level and fog; the real state is put back afterwards (synchronous, so no frame sees it)
function withAllVisible(q, fog, fn) {
  const saved = [], keep = { fog: scene.fog, q: getQuality() };
  scene.traverse(o => { saved.push(o, o.visible, o.frustumCulled); o.visible = true; o.frustumCulled = false; });
  const sh = []; for (const k in lights) { const l = lights[k]; if (l.isLight && l.castShadow) sh.push(l, l.shadow.autoUpdate, l.shadow.needsUpdate); }
  try {
    post.setLevel(q); scene.fog = fog;
    for (let i = 0; i < sh.length; i += 3) { sh[i].shadow.autoUpdate = true; sh[i].shadow.needsUpdate = true; }
    post.renderer.shadowMap.needsUpdate = true;
    return fn();
  } finally {
    for (let i = 0; i < saved.length; i += 3) { saved[i].visible = saved[i + 1]; saved[i].frustumCulled = saved[i + 2]; }
    for (let i = 0; i < sh.length; i += 3) { sh[i].shadow.autoUpdate = sh[i + 1]; sh[i].shadow.needsUpdate = sh[i + 2]; }
    scene.fog = keep.fog; post.setLevel(keep.q); post.renderer.shadowMap.needsUpdate = false;
  }
}
const emptyScene = new THREE.Scene();
function prewarm() {
  const t0 = performance.now(), R = post.renderer;
  const pending = [], steps = [];
  for (const q of ['high', 'low', 'medium']) {
    // every material x (street / house fog) for this level: renderer.compileAsync builds all programs (even of hidden objects); the link runs on the driver's compile threads
    for (const f of [fogOut, fogIn]) steps.push(() => { pending.push(withAllVisible(q, f, () => R.compileAsync(scene, camera))); });
  }
  // Linking is not the only first-use cost: shadow-depth programs only exist once a shadow map is rendered, and drivers finish shaders at the first draw.
  // So every (level x fog) also gets one real draw of the whole scene into a tiny target of the same format / MSAA, then the post / bloom / SMAA passes once per level.
  for (const q of ['high', 'low', 'medium']) {
    steps.push(() => { for (const fl of post.floatOK ? [false, true] : [false]) { const t = post.tinyTarget(q, fl); for (const f of [fogOut, fogIn]) withAllVisible(q, f, () => { R.setRenderTarget(t); R.render(scene, camera); R.setRenderTarget(null); }); t.dispose(); t.depthTexture.dispose(); } });
    steps.push(() => withAllVisible(q, fogOut, () => post.render(emptyScene, camera)));
  }
  return new Promise((res) => {
    let i = 0;
    const next = () => {
      if (i < steps.length) { LP.steps = i / steps.length; reportProgress(); try { steps[i++](); } catch (e) { console.warn('prewarm', e); } setTimeout(next, 0); return; }
      Promise.all(pending).catch(() => {}).then(() => { LP.steps = 1; LP.done = 1; reportProgress(); gameReady = true; prewarm.ms = performance.now() - t0; res(); if (wantStart) finishLoading(); });
    };
    setTimeout(next, 0);
  });
}
const prewarmed = Promise.all([propsLoaded, vmLoaded]).then(() => { texPass(); return texReady(); }).then(() => { roofSnow(scene); }).then(() => new Promise(r => setTimeout(r, 50))).then(() => prewarm());

if (DEBUG) { window.__snd = {   // scripts wait for __snd.ready (set once everything is prewarmed) so they start on a settled page
    mk, blockedBetween, voiceDebug: A.voiceDebug, voiceTrigger: A.voiceTrigger, voiceRender: A.voiceRender, G, interior, farList: () => _far, player, child, vm, level, camera, renderer: post.renderer, scene,
    post, fly, opening, city, LS, sleigh, laneRoots: _laneRoots, rndSeed: getSeed, rndCalls, ready: false, start(o = {}) { startGame(o); }, prewarmMs: () => prewarm.ms,
    tp(x, z, yaw = 0, y) { player.place(x, z, yaw, y ?? (player.pos.y)); },
    caught, finish, startRoof, startClimb, enterHide, hides: level.hides, inside() { G.state = 'descend'; G.descT = 2.1; },
    reset(cp) { resetWorld(!!cp); }, readClue, chooseGift, openLedger, closeLedger, CLUES, startEpilogue, epilogueFrame, endingCard,
    archTrain, THREE, stage, tut, ext, handPresent, setLadder, takeLadder, placeLadder, vm, G, camera, tx: { exclusion, classify, texturize }, sim(sec, dt = 0.05) { for (let t = 0; t < sec; t += dt) { archTrain.update(dt, player, G.state === 'play' && G.phase === 'street', tutOn() ? tut.step : 0); if (G.state === 'play') { vm.update(dt, { speed: player.speed, crouch: player.crouch, y: player.pos.y }); player.locked = vm.locked; if (G.openLock) { lockTick(dt); radioBusy -= dt; if (radioBusy <= 0 && radioQueue.length) { const [txt, ms] = radioQueue.shift(); hud.say('先輩', txt, ms); radioBusy = ms / 1000 + 0.3; } } player.update(dt, true); if (G.hide) hideView(dt); if (G.phase === 'street' && tut.on && !G.openLock) tut.update(dt); } else if (G.state === 'tutfail') { player.update(dt, false); tut.failFrame(dt); } } },
    done() { G.tree = G.stocking = G.letterRead = true; refs.presentTree.visible = refs.stockingPresent.visible = true; objectives(); },
  }; prewarmed.then(() => { window.__snd.ready = true; }); }
