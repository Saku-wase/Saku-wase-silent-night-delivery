// node top8.cjs port tag cx cz h : straight-down opening pose
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const [port,tag,cx,cz,h]=[process.argv[2],process.argv[3],+process.argv[4],+process.argv[5],+process.argv[6]];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial`);await p.waitForFunction(()=>window.__snd&&__snd.ready,null,{timeout:300000});
await p.evaluate(()=>{__snd.city.freeze=41;__snd.start();});await p.waitForFunction(()=>__snd.opening.active,null,{timeout:60000});
await p.evaluate(()=>{__snd.opening.paused=true;});
await p.evaluate(P=>{__snd.opening.t=26;const pr=__snd.opening.prog;if(!pr.orig)pr.orig=pr.poseAt;pr.poseAt=(t,out)=>{pr.orig(t,out);out.p.set(P.x,P.h,P.z);out.q.set(-Math.SQRT1_2,0,0,Math.SQRT1_2);out.fov=50;return out;};},{x:cx,z:cz,h});
await p.waitForTimeout(2500);await p.screenshot({path:`${tag}.png`});await b.close();})();
