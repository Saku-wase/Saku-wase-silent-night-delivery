const {chromium}=require('/opt/node-tools/node_modules/playwright');
const port=process.argv[2]||5250;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial`);await p.waitForFunction(()=>window.__snd&&__snd.ready,null,{timeout:300000});
await p.evaluate(()=>{__snd.city.freeze=41;__snd.start();});await p.waitForFunction(()=>__snd.opening.active,null,{timeout:60000});
await p.waitForTimeout(1500);await p.evaluate(()=>{__snd.opening.skip();});await p.waitForFunction(()=>__snd.G.state==='play',null,{timeout:60000});await p.waitForTimeout(800);
await p.evaluate(()=>__snd.startRoof());await p.waitForTimeout(300);
await p.evaluate(async()=>{window.T=await import('/node_modules/three/build/three.module.js');});
for(const [n,ly,pix] of [['S',0,[[300,262],[330,275],[360,270],[390,285],[410,290],[320,295]]],['SE',Math.PI/4,[[660,270],[700,280],[740,290],[770,300],[230,280]]]]){
 await p.evaluate(ly=>{__snd.G.roofT=9.5;__snd.G.lookYaw=ly;__snd.G.lookPitch=-0.02;},ly);await p.waitForTimeout(700);
 await p.screenshot({path:'roof'+n+'.png'});
 const r=await p.evaluate(pix=>{const cam=__snd.camera;cam.updateMatrixWorld(true);let out='';for(const [x,y] of pix){const rc=new T.Raycaster();rc.setFromCamera({x:x/480-1,y:1-y/270},cam);const hs=rc.intersectObject(__snd.scene,true).filter(h=>{let q=h.object;while(q){if(!q.visible)return false;q=q.parent;}return h.object.type!=='Points'&&!(h.object.material&&h.object.material.transparent);});const h=hs[0];if(!h){out+=x+','+y+' none\n';continue;}const o=h.object,m=Array.isArray(o.material)?o.material[h.face.materialIndex||0]:o.material;let nm=[];let q=o;while(q&&nm.length<4){nm.push(q.name||q.type);q=q.parent;}
 const nw=h.face.normal.clone().transformDirection(o.matrixWorld);if(h.instanceId!==undefined){const M=new T.Matrix4();o.getMatrixAt(h.instanceId,M);const n2=h.face.normal.clone().applyMatrix3(new T.Matrix3().getNormalMatrix(new T.Matrix4().multiplyMatrices(o.matrixWorld,M))).normalize();nw.copy(n2);}
 out+=`${x},${y} ${nm.join('<')} ${m.type} snow:${!!m.userData.roofSnow} map:${!!m.map} nmap:${!!m.normalMap} flat:${!!m.flatShading} d=${h.distance.toFixed(1)} ny=${nw.y.toFixed(3)} pt=${h.point.toArray().map(v=>v.toFixed(1))} geomN=${!!o.geometry.attributes.normal}\n`;}return out;},pix);
 console.log('== '+n+'\n'+r);}
await b.close();})();
