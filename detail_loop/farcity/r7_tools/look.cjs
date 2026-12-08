// node look.cjs port tag px,py,pz tx,ty,tz [fov]  : opening frame from a custom pose
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const [port,tag,P,T,fov]=[process.argv[2],process.argv[3],process.argv[4].split(',').map(Number),process.argv[5].split(',').map(Number),+(process.argv[6]||65)];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:960,height:540}});
await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial`);await p.waitForFunction(()=>window.__snd&&__snd.ready,null,{timeout:300000});
await p.evaluate(()=>{__snd.city.freeze=41;__snd.start();});await p.waitForFunction(()=>__snd.opening.active,null,{timeout:60000});
await p.evaluate(([P,T,fov])=>{__snd.opening.paused=true;__snd.opening.t=26;const pr=__snd.opening.prog;if(!pr.orig)pr.orig=pr.poseAt;const TH=__snd.THREE;const m=new TH.Matrix4().lookAt(new TH.Vector3(...P),new TH.Vector3(...T),new TH.Vector3(0,1,0));const q=new TH.Quaternion().setFromRotationMatrix(m);pr.poseAt=(t,out)=>{pr.orig(t,out);out.p.set(...P);out.q.copy(q);out.fov=fov;return out;};},[P,T,fov]);
await p.waitForTimeout(2000);await p.screenshot({path:`${tag}.png`});await b.close();})();
