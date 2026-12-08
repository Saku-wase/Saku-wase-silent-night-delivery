const {chromium}=require('/opt/node-tools/node_modules/playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:960,height:540}});
await p.goto(`http://localhost:5272/?debug&nolock&q=medium&notutorial`);await p.waitForFunction(()=>window.__snd&&__snd.ready,null,{timeout:300000});
await p.evaluate(()=>{__snd.city.freeze=41;__snd.start();});await p.waitForFunction(()=>__snd.opening.active,null,{timeout:60000});
await p.evaluate(()=>{__snd.opening.paused=true;});

for(let t=24;t<=44;t+=2){await p.evaluate(t=>{__snd.opening.t=t;},t);await p.waitForTimeout(400);
const r=await p.evaluate(()=>{const c=__snd.camera,V=__snd.THREE.Vector3;c.updateMatrixWorld();const o={pos:[c.position.x|0,c.position.y|0,c.position.z|0]};for(const [n,x,z] of [['plaza',-85,-290],['school',-100,284]]){const q=new V(x,10,z).project(c);o[n]=[Math.round((q.x+1)*480),Math.round((1-q.y)*270),+q.z.toFixed(2)];}return o;});
console.log(t,JSON.stringify(r));}
await b.close();})();
