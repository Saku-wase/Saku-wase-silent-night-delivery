// Optional preview ghosts (design Q6): a GLB of what the GAME builds around each area, written to stage/preview/<area>.glb (gitignored, generated locally, never exported).
//   npm run stage:preview                       start a dev server on a free port, dump every area
//   node tools/stage_preview.cjs --port 5173 --area lane,road     use a running dev server, only these areas
// A headless browser loads the game, collects the world-space triangles of the area's stage chunks (or, for the lane, of the lane scene), and this script writes them as one flat glTF 2.0 mesh per
// group (positions only, a translucent material). Import into Blender with tools/stage_preview_import.py (collection 95_preview: hide_select, wire, stripped from the .blend on every export).
const fs = require('fs'), path = require('path'), cp = require('child_process'), http = require('http');
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const a = process.argv.slice(2), arg = (k) => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
const root = path.join(__dirname, '..');
const AREAS = { market: ['market'], station: ['stn'], alley: ['alleyN', 'alleyS'], road: ['road1', 'road2', 'road3', 'roadEnd'], lane: ['@lane'] };
const want = (arg('--area') || Object.keys(AREAS).join(',')).split(',');
const up = (port) => new Promise(r => http.get(`http://localhost:${port}/`, () => r(true)).on('error', () => r(false)));

function glb(groups) {   // groups: [{ name, pos: Float32Array }]
  const bin = Buffer.concat(groups.map(g => Buffer.from(g.pos.buffer, g.pos.byteOffset, g.pos.byteLength)));
  const views = [], accessors = [], meshes = [], nodes = []; let off = 0;
  groups.forEach((g, i) => {
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let k = 0; k < g.pos.length; k += 3) for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], g.pos[k + j]); mx[j] = Math.max(mx[j], g.pos[k + j]); }
    views.push({ buffer: 0, byteOffset: off, byteLength: g.pos.byteLength, target: 34962 }); accessors.push({ bufferView: i, componentType: 5126, count: g.pos.length / 3, type: 'VEC3', min: mn, max: mx });
    meshes.push({ name: g.name, primitives: [{ attributes: { POSITION: i }, material: 0, mode: 4 }] }); nodes.push({ name: g.name, mesh: i }); off += g.pos.byteLength;
  });
  const json = { asset: { version: '2.0', generator: 'stage_preview.cjs' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, accessors, bufferViews: views, buffers: [{ byteLength: bin.length }],
    materials: [{ name: 'preview', pbrMetallicRoughness: { baseColorFactor: [0.55, 0.7, 0.95, 0.35], metallicFactor: 0, roughnessFactor: 1 }, alphaMode: 'BLEND', doubleSided: true }] };
  let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - j.length % 4) % 4, 0x20)]);
  const b = Buffer.concat([bin, Buffer.alloc((4 - bin.length % 4) % 4)]);
  const head = Buffer.alloc(12); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + b.length, 8);
  const ch = (len, type) => { const h = Buffer.alloc(8); h.writeUInt32LE(len, 0); h.write(type, 4, 'latin1'); return h; };
  return Buffer.concat([head, ch(j.length, 'JSON'), j, ch(b.length, 'BIN\0'), b]);
}
(async () => {
  let port = +arg('--port'), vite = null;
  if (!port) { port = 5790 + Math.floor(Math.random() * 100); vite = cp.spawn('npx', ['vite', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'ignore' }); for (let i = 0; i < 60 && !(await up(port)); i++) await new Promise(r => setTimeout(r, 500)); }
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&tutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  fs.mkdirSync(path.join(root, 'stage/preview'), { recursive: true });
  for (const area of want) {
    const keys = AREAS[area]; if (!keys) { console.log('stage_preview: unknown area', area); continue; }
    const res = await p.evaluate((keys) => {
      const T = __snd.THREE, v = new T.Vector3(), im = new T.Matrix4(), w = new T.Matrix4(), groups = [];
      const b64 = (f32) => { const u8 = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
      const skip = new Set([__snd.ext.sky, __snd.ext.snow]);
      const roots = []; for (const k of keys) { if (k === '@lane') __snd.laneRoots.forEach(r => { if (!skip.has(r) && r.name !== 'passerby') roots.push(['lane', r]); }); else { const ch = __snd.stage.chunks.find(c => c.name === k); if (ch) roots.push([k, ch.group]); } }
      for (const [name, root] of roots) {
        const parts = []; let n = 0; root.updateMatrixWorld(true);
        root.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || /sky|snow|Dust|halo|passerby/i.test(o.name) || (o.material && o.material.transparent && o.material.blending === 2)) return;
          const g = o.geometry, pos = g.attributes.position, idx = g.index, nv = idx ? idx.count : pos.count, ni = o.isInstancedMesh ? o.count : 1, res = new Float32Array(nv * ni * 3); let q = 0;
          for (let ii = 0; ii < ni; ii++) { if (o.isInstancedMesh) { o.getMatrixAt(ii, im); w.multiplyMatrices(o.matrixWorld, im); } else w.copy(o.matrixWorld);
            for (let t = 0; t < nv; t++) { v.fromBufferAttribute(pos, idx ? idx.getX(t) : t).applyMatrix4(w); res[q++] = v.x; res[q++] = v.y; res[q++] = v.z; } }
          parts.push(res); n += res.length; });
        const all = new Float32Array(n); let o = 0; for (const r of parts) { all.set(r, o); o += r.length; }
        groups.push({ name, pos: b64(all) });
      }
      return groups;
    }, keys);
    const groups = res.map(g => { const bf = Buffer.from(g.pos, 'base64'); const pos = new Float32Array(bf.length / 4); for (let i = 0; i < pos.length; i++) pos[i] = bf.readFloatLE(i * 4); return { name: g.name, pos }; });
    // Blender axes: x, -z, y (the importer turns it back; here the GLB keeps three's axes, the importer maps them)
    const f = path.join(root, 'stage/preview', area + '.glb'); fs.writeFileSync(f, glb(groups));
    console.log('stage_preview:', area, groups.map(g => g.name + ' ' + g.pos.length / 9 + ' tris').join(', '), '->', path.relative(root, f), (fs.statSync(f).size / 1e6).toFixed(1) + ' MB');
  }
  await b.close(); if (vite) vite.kill();
})();
