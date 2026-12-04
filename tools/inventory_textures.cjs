// Lists every Mesh/InstancedMesh/SkinnedMesh material without a `map` (flat colour), grouped by material type.
// usage: PW=/opt/node-tools/node_modules/playwright/index.js node tools/inventory_textures.cjs <out.txt> [url=http://localhost:5180]
// Needs the vite dev server (a stack of the material constructor is captured by prepending a tiny module to main.js).
const { chromium } = require(process.env.PW || 'playwright');
const fs = require('fs');
const out = process.argv[2] || 'textures_inventory.txt', base = process.argv[3] || 'http://localhost:5180', extra = process.argv[4] || '';   // extra: e.g. '&notex' for the flat-colour state
(async () => {
  const main = await (await fetch(base + '/src/main.js')).text();
  const threeUrl = main.match(/from "(\/node_modules\/\.vite\/deps\/three\.js[^"]*)"/)[1];
  const hook = `import * as TH from "${threeUrl}";
Object.defineProperty(TH.Material.prototype, 'uuid', { configurable: true, set(v) { Object.defineProperty(this, 'uuid', { value: v, writable: true, configurable: true, enumerable: true }); Object.defineProperty(this, '_stk', { value: new Error().stack, configurable: true }); }, get() { return undefined; } });`;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.route('**/src/main.js*', async r => { const t = await (await r.fetch()).text(); r.fulfill({ contentType: 'text/javascript', body: hook + '\n' + t }); });
  p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 200)); }); await p.goto(base + '/?debug&q=medium' + extra);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 300000 });
  await p.evaluate(() => { __snd.start({ nolock: true }); }); await p.waitForTimeout(2500);
  const rows = await p.evaluate(() => {
    const T = __snd.THREE, seen = new Map(), res = [], tx = __snd.tx, cam = __snd.camera;
    const path = (o) => { const a = []; for (let n = o; n; n = n.parent) a.push(n.name || n.type); return a.slice(0, 4).join('<'); };
    const hintOf = (o) => { let s = ''; for (let n = o, i = 0; n && i < 4; n = n.parent, i++) s += ' ' + (n.name || ''); return s.toLowerCase(); };
    const inCam = (o) => { for (let n = o; n; n = n.parent) { if (n === cam) return true; } return false; };
    const bb = new T.Box3(), sz = new T.Vector3();
    __snd.scene.traverse(o => {
      if (!(o.isMesh || o.isInstancedMesh || o.isSkinnedMesh)) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m => {
        if (!m || m.map) return;
        o.geometry.computeBoundingBox(); bb.copy(o.geometry.boundingBox); bb.getSize(sz);
        let e = seen.get(m.uuid);
        if (!e) {
          let why = tx.exclusion(o, m);
          if (!why && inCam(o) && !(o.name === 'carryLadder' || (o.parent && o.parent.name === 'carryLadder'))) why = 'viewmodel / first-person hands (left as is)';
          const hex = m.color ? m.color.getHex() : 0, dim = Math.max(sz.x * o.scale.x, sz.y * o.scale.y, sz.z * o.scale.z);
          e = { type: m.type, color: m.color ? m.color.getHexString() : '-', vc: !!m.vertexColors, tr: !!m.transparent, op: m.opacity, why, cls: why ? '' : (m.vertexColors ? 'atlas(per-vertex)' : tx.classify(hex, hintOf(o) + ' ' + (m.name || '').toLowerCase(), dim)), emi: m.emissive ? m.emissive.getHexString() : '-', n: 0, inst: 0, maxSize: [0, 0, 0], owners: new Set(), stack: m._stk || '' };
          seen.set(m.uuid, e); res.push(e);
        }
        e.n++; e.inst += o.isInstancedMesh ? o.count : 1;
        const s = [sz.x * o.scale.x, sz.y * o.scale.y, sz.z * o.scale.z]; if (s[0] * s[1] * s[2] > e.maxSize[0] * e.maxSize[1] * e.maxSize[2]) e.maxSize = s;
        if (e.owners.size < 3) e.owners.add(path(o));
      });
    });
    return res.map(e => ({ ...e, owners: [...e.owners] }));
  });
  await b.close();
  const srcLines = {}; const getLine = (f, n) => { const fp = 'src/' + f; if (!(fp in srcLines)) { try { srcLines[fp] = fs.readFileSync(fp, 'utf8').split('\n'); } catch { srcLines[fp] = []; } } return (srcLines[fp][n - 1] || '').trim(); };
  const where = (stk) => { const fr = stk.split('\n').filter(l => !/set uuid|main.js:2:/.test(l)).map(l => l.match(/\/src\/([\w.]+\.js)[^:]*:(\d+):(\d+)/)).filter(Boolean); for (const f of fr) { const t = getLine(f[1], +f[2]); if (/^(const|let) ([LB]|lam|basic|mat|M\d?) = \(/.test(t) || /^const (L|B) =/.test(t)) continue; return f[1] + ':' + f[2]; } return fr[0] ? fr[0][1] + ':' + fr[0][2] : 'glb/unknown'; };
  const lines = []; const kept = [], skipped = [];
  for (const e of rows) { e.where = where(e.stack); (e.why ? skipped : kept).push(e); }
  const G = {}; kept.forEach(e => (G[e.cls] ||= []).push(e));
  const fmt = (e) => `#${e.color}${e.vc ? ' vc' : ''}${e.tr ? ' tr' + e.op : ''}${e.emi !== '-' && e.emi !== '000000' ? ' emi#' + e.emi : ''}  ${e.type.replace('Mesh', '').replace('Material', '')}  ${e.where}  meshes=${e.n} inst=${e.inst}  max=${e.maxSize.map(v => v.toFixed(2)).join('x')}  owner=${e.owners.join(' | ')}`;
  lines.push(`# untextured (no map) materials. total without map: ${rows.length}; listed (must be textured): ${kept.length}; intentional exclusions: ${skipped.length}`);
  lines.push('# grouped by the texture class they are assigned (src/texclass.js); columns: flat colour, type, file:line of the material, mesh count, instance count, max size m, owner');
  for (const g of Object.keys(G).sort()) { lines.push(`\n## ${g} (${G[g].length})`); G[g].sort((a, b) => a.color.localeCompare(b.color)).forEach(e => lines.push(fmt(e))); }
  const R = {}; skipped.forEach(e => (R[e.why] ||= []).push(e));
  lines.push(`\n## intentional exclusions (${skipped.length})`);
  for (const w of Object.keys(R).sort()) { lines.push(`\n### ${w} (${R[w].length})`); R[w].forEach(e => lines.push(fmt(e))); }
  fs.writeFileSync(out, lines.join('\n') + '\n'); fs.writeFileSync(out.replace(/\.txt$/, '.json'), JSON.stringify(rows.map(e => ({ ...e, stack: undefined })), null, 1));
  console.log('listed', kept.length, 'excluded', skipped.length);
})();
