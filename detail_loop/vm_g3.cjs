// node vm_g3.cjs [outdir] - view-model check in the ext_lane pose at 3 wrist yaw angles: cuff green show-through % and present bbox height (1280x720)
const {chromium}=require(process.env.PW||'playwright');const fs=require('fs');const OUT=process.argv[2]||'/tmp/vm';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1280,height:720}});p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.goto('http://localhost:5180/?debug&nograde');await p.waitForFunction(()=>window.__snd,null,{timeout:120000});await p.waitForTimeout(1500);
await p.evaluate(()=>{__snd.start();});await p.waitForTimeout(6000);
await p.evaluate(async()=>{window.T=await import('/node_modules/three/build/three.module.js');document.getElementById('hud').style.display='none';__snd.player.hidden=true;__snd.tp(-9,-1.6,-1.69,0);__snd.player.pitch=0.12;});await p.waitForTimeout(1500);
const PNG=require('zlib');
for(const yaw of [-0.25,0,0.25]){
 await p.evaluate((y)=>{__snd.vm.root.rotation.y=y;},yaw);await p.waitForTimeout(900);
 const info=await p.evaluate(()=>{const cam=__snd.camera;cam.updateMatrixWorld(true);const out={};const v=new T.Vector3();
  __snd.vm.root.traverse(m=>{if(m.isSkinnedMesh){m.skeleton.update();const pos=m.geometry.attributes.position;let mn=[1e9,1e9],mx=[-1e9,-1e9];for(let i=0;i<pos.count;i++){m.getVertexPosition(i,v);v.applyMatrix4(m.matrixWorld).project(cam);const px=(v.x+1)/2*1280,py=(1-v.y)/2*720;mn=[Math.min(mn[0],px),Math.min(mn[1],py)];mx=[Math.max(mx[0],px),Math.max(mx[1],py)];}out[m.name]=[mn,mx].flat().map(Math.round);}
   });
  // present = non-skinned meshes under the palm holder
  let mn=[1e9,1e9],mx=[-1e9,-1e9];__snd.vm.root.traverse(m=>{if(m.isMesh&&!m.isSkinnedMesh&&m.visible){const g=m.geometry;g.computeBoundingBox();const bb=g.boundingBox;for(let i=0;i<8;i++){v.set(i&1?bb.max.x:bb.min.x,i&2?bb.max.y:bb.min.y,i&4?bb.max.z:bb.min.z).applyMatrix4(m.matrixWorld).project(cam);const px=(v.x+1)/2*1280,py=(1-v.y)/2*720;mn=[Math.min(mn[0],px),Math.min(mn[1],py)];mx=[Math.max(mx[0],px),Math.max(mx[1],py)];}}});
  out.present=[mn,mx].flat().map(Math.round);return out;});
 await p.screenshot({path:`${OUT}/vm_${yaw}.png`});
 console.log(yaw,JSON.stringify(info));}
await b.close();})();
