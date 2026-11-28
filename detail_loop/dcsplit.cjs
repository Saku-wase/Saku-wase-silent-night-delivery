// node detail_loop/dcsplit.cjs "[x,z,yaw,pitch]" [port] [out.json] - per-object draw log for one frame: p=M main / R reflector / S shadow, with world pos + tris.
// Summarise: python3 -c "import json,collections as C;d=json.load(open('out.json'));r=C.Counter();[r.update({(x['p'],'house' if 0<x['x']<11.6 and .3<x['z']<11.6 else 'ext'):1}) for x in d['rows']];print(d['info'],r)"
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const POSE=JSON.parse(process.argv[2]||'[-9,-1.6,-1.69,0.12]');const PORT=process.argv[3]||5180;
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.goto('http://localhost:'+PORT+'/?debug');await p.waitForFunction(()=>window.__snd,null,{timeout:120000});await p.waitForTimeout(1500);
await p.evaluate(()=>{__snd.start();});await p.waitForTimeout(6000);
await p.evaluate(([x,z,yaw,pitch])=>{__snd.tp(x,z,yaw,0);__snd.player.pitch=pitch;},POSE);await p.waitForTimeout(1500);
const r=await p.evaluate(()=>new Promise(res=>{const S=__snd.scene;const rows=[];
 const nm=o=>{let n=[];let q=o;while(q&&q!==S&&n.length<4){n.push(q.name||q.type);q=q.parent;}const m=Array.isArray(o.material)?o.material[0]:o.material;return n.reverse().join('>')+'|'+(m&&m.type&&m.type.replace('Mesh','').replace('Material',''))+'|'+(m&&m.color?m.color.getHexString():'')+(o.isInstancedMesh?'|i'+o.count:'')+(m&&m.transparent?'|T':'');};
 const tri=o=>{const g=o.geometry;if(!g||!o.isMesh)return 0;const n=g.index?g.index.count:(g.attributes.position?g.attributes.position.count:0);let c=Math.round(n/3);if(g.drawRange&&g.drawRange.count<Infinity)c=Math.round(Math.min(n,g.drawRange.count)/3);return c*(o.isInstancedMesh?o.count:1);};
 const hooks=[];const V=new __snd.camera.position.constructor();
 S.traverse(o=>{if(o.isMesh||o.isPoints||o.isLine||o.isSprite){const a=o.onAfterRender,bs=o.onAfterShadow;hooks.push([o,a,bs]);
  o.onAfterRender=function(r,s,cam){o.getWorldPosition(V);rows.push({p:cam===__snd.camera?'M':'R',k:nm(o),x:+V.x.toFixed(1),y:+V.y.toFixed(1),z:+V.z.toFixed(1),t:tri(o),u:o.uuid.slice(0,6)});};
  o.onAfterShadow=function(){o.getWorldPosition(V);rows.push({p:'S',k:nm(o),x:+V.x.toFixed(1),y:+V.y.toFixed(1),z:+V.z.toFixed(1),t:tri(o)});};}});
 const R=__snd.renderer;const L=[];S.traverse(o=>{if(o.isLight&&o.castShadow)L.push(o.type+' vis'+o.visible+' '+o.position.toArray().map(v=>v.toFixed(1)));});
 requestAnimationFrame(()=>{rows.length=0;R.info.autoReset=false;R.info.reset();requestAnimationFrame(()=>{const info={calls:R.info.render.calls,tris:R.info.render.triangles};R.info.autoReset=true;hooks.forEach(([o,a,bs])=>{o.onAfterRender=a;o.onAfterShadow=bs;});res({info,L,rows});});});}));
require('fs').writeFileSync(process.argv[4]||'/dev/stdout',JSON.stringify(r));await b.close();})();
