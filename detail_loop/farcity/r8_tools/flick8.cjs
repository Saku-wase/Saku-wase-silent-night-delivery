// node shot7.cjs port tag views(comma: S,SE,SW,E,N,WNW,W,approach,circle,op5,op7.5)
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const port=process.argv[2],tag=process.argv[3],views=['S'];
const POSES={'op5':{p:[45.95494334030103,109.28622866528923,27.052591705505797],q:[0.0028660876154698554,0.6724363764126814,0.016925303173053338,0.7399558360681152],fov:71.04406009208775},
'op7.5':{p:[3.0566348794336005,71.14063637787953,-21.3391341470298],q:[-0.015189787731546752,0.6944731436817746,0.04278824558907904,0.7180845974485404],fov:68.84992448498397}};
const RY={S:0,E:Math.PI/2,N:Math.PI,WNW:-2.05,W:-Math.PI/2,SW:-Math.PI/4,SE:Math.PI/4};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial`);await p.waitForFunction(()=>window.__snd&&__snd.ready,null,{timeout:300000});
await p.evaluate(()=>{__snd.city.freeze=41;__snd.start();});await p.waitForFunction(()=>__snd.opening.active,null,{timeout:60000});
const TT={circle:10,approach:26,train:11.9};const opv=views.some(v=>v in TT||POSES[v]);if(opv)await p.evaluate(()=>{__snd.opening.paused=true;});
for(const v of views){ if(v in TT){await p.evaluate(t=>{__snd.opening.t=t;},TT[v]);await p.waitForTimeout(1500);await p.screenshot({path:`${tag}_${v}.png`});}
 if(POSES[v]){await p.evaluate(P=>{__snd.opening.t=10;const pr=__snd.opening.prog;if(!pr.orig)pr.orig=pr.poseAt;pr.poseAt=(t,out)=>{pr.orig(t,out);out.p.set(...P.p);out.q.set(...P.q);out.fov=P.fov;return out;};},POSES[v]);await p.waitForTimeout(1200);await p.screenshot({path:`${tag}_${v}.png`});await p.evaluate(()=>{const pr=__snd.opening.prog;if(pr.orig)pr.poseAt=pr.orig;});}}
const rv=views.filter(v=>v in RY);
if(rv.length){await p.waitForTimeout(opv?2500:1500);if(opv){await p.evaluate(()=>{__snd.opening.paused=false;});await p.waitForTimeout(500);}await p.evaluate(()=>{__snd.opening.skip();});await p.waitForFunction(()=>__snd.G.state==='play',null,{timeout:60000});await p.waitForTimeout(800);
await p.evaluate(()=>__snd.startRoof());await p.waitForTimeout(300);
for(const v of rv){await p.evaluate(ly=>{__snd.G.roofT=9.5;__snd.G.lookYaw=ly;__snd.G.lookPitch=-0.02;},RY[v]);await p.waitForTimeout(700);await p.evaluate(()=>{__snd.scene.traverse(o=>{if(o.isPoints&&o.material&&o.material.isPointsMaterial)o.visible=false;});});for(let i=0;i<4;i++){await p.evaluate(t=>{__snd.city.freeze=t;},41+i*.5);await p.waitForTimeout(400);await p.screenshot({path:`flick_${tag}_${i}.png`});}}}
console.log('errors',errs.slice(0,3));await b.close();})();
