// node shot_r5.cjs <port> <tag> [which]   op5/op7.5/op9.5 = the r4 opening camera poses injected through opening.prog.poseAt (the opening itself is paused at t=10: exposure .6 / lift .35, the same values the old opening had at 5-9.5 s)
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const S='/tmp/claude-0/-home-user-saku-wase-silent-night-delivery/2d5c1803-429c-5713-8ca4-459dd1788a2d/scratchpad/farcity/';
const port=process.argv[2]||5230, tag=process.argv[3]||'r5_after', which=process.argv[4]||'all';
const POSES={'5':{p:[45.95494334030103,109.28622866528923,27.052591705505797],q:[0.0028660876154698554,0.6724363764126814,0.016925303173053338,0.7399558360681152],fov:71.04406009208775},
'7.5':{p:[3.0566348794336005,71.14063637787953,-21.3391341470298],q:[-0.015189787731546752,0.6944731436817746,0.04278824558907904,0.7180845974485404],fov:68.84992448498397},
'9.5':{p:[-20.937768573565673,32.18033705934102,-0.9060155389753568],q:[-0.07516984492071596,0.6187684858847996,0.0898775927519263,0.7767863757890885],fov:66.92162259047524}};
(async()=>{const b=await chromium.launch();
const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://localhost:${port}/?debug&nolock&q=medium`);
await p.waitForFunction(()=>window.__snd&&window.__snd.ready,null,{timeout:300000});
const info=()=>p.evaluate(()=>new Promise(res=>{const R=__snd.renderer;R.info.autoReset=false;requestAnimationFrame(()=>{R.info.reset();requestAnimationFrame(()=>{const i=R.info.render;const o={calls:i.calls,tris:i.triangles,prog:R.info.programs.length};R.info.autoReset=true;res(o);});});}));
await p.evaluate(()=>{__snd.city.freeze=41;__snd.start();});
await p.waitForFunction(()=>__snd.opening.active,null,{timeout:60000});
if(which==='all'||which==='op'){
 await p.evaluate(()=>{__snd.opening.paused=true;__snd.opening.t=10;});
 for(const k of Object.keys(POSES)){await p.evaluate(([k,P])=>{const pr=__snd.opening.prog;if(!pr.orig)pr.orig=pr.poseAt;pr.poseAt=(t,out)=>{pr.orig(t,out);out.p.set(...P.p);out.q.set(...P.q);out.fov=P.fov;return out;};},[k,POSES[k]]);await p.waitForTimeout(1200);await p.screenshot({path:S+tag+'_op'+k+'.png'});console.log('op',k,JSON.stringify(await info()));}
 await p.evaluate(()=>{const pr=__snd.opening.prog;pr.poseAt=pr.orig;});
}
if(which==='opnew'){ // the new opening itself: circle phase and sleigh approach
 await p.evaluate(()=>{__snd.opening.paused=true;});
 for(const t of [10,26]){await p.evaluate(t=>{__snd.opening.t=t;},t);await p.waitForTimeout(1500);await p.screenshot({path:S+tag+'_'+(t<20?'circle':'approach')+'.png'});console.log('opnew',t,JSON.stringify(await info()));}
}
await p.waitForTimeout(2500);await p.evaluate(()=>{__snd.opening.paused=false;__snd.opening.skip();});
try{await p.waitForFunction(()=>__snd.G.state==='play',null,{timeout:60000});}catch(e){console.log('TIMEOUT state',await p.evaluate(()=>__snd.G.state),errs.slice(0,5));throw e;}await p.waitForTimeout(800);
if(which==='all'||which==='roof'||/^roof/.test(which)){
await p.evaluate(()=>__snd.startRoof());await p.waitForTimeout(300);
const views=[['S',0],['E',Math.PI/2],['N',Math.PI],['WNW',-2.05],['W',-Math.PI/2],['SW',-Math.PI/4],['SE',Math.PI/4]];
for(const [n,ly] of views){
 if(which!=='all'&&which!=='roof'&&which!=='roof'+n)continue;
 await p.evaluate(ly=>{__snd.G.roofT=9.5;__snd.G.lookYaw=ly;__snd.G.lookPitch=-0.02;},ly);await p.waitForTimeout(700);
 await p.screenshot({path:S+tag+'_roof'+n+'.png'});console.log('roof',n,JSON.stringify(await info()));}}
console.log('city',JSON.stringify(await p.evaluate(()=>({...__snd.city.stats}))));
console.log('errors',errs);await b.close();})();
