// node motion_r7.cjs <port> : roof S, roof SW and the opening circle; 10 s of uTime at 4 fps (41 frames: city.freeze stepped 41 -> 51 in .25 s steps; software GL needs ~2.4 s a screenshot, so real time cannot give 4 fps), snow-flake Points hidden -> r7_mot_<view>_<i>.png ; then python motion_r7.py
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const S='/tmp/claude-0/-home-user-saku-wase-silent-night-delivery/2d5c1803-429c-5713-8ca4-459dd1788a2d/scratchpad/farcity/';
const port=process.argv[2]||5272, N=41;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial`);await p.waitForFunction(()=>window.__snd&&__snd.ready,null,{timeout:300000});
const hide=()=>p.evaluate(()=>{__snd.scene.traverse(o=>{if(o.isPoints&&o.material&&o.material.isPointsMaterial)o.visible=false;});});
const shoot=async(view)=>{await hide();const t0=Date.now();for(let i=0;i<N;i++){await p.evaluate(t=>{__snd.city.freeze=t;},41+i*.25);await p.waitForTimeout(300);await p.screenshot({path:`${S}r7_mot_${view}_${i}.png`});}console.log(view,'span ms',Date.now()-t0);};
await p.evaluate(()=>{__snd.start();});await p.waitForFunction(()=>__snd.opening.active,null,{timeout:60000});
await p.evaluate(()=>{__snd.opening.paused=true;__snd.opening.t=10;});await p.waitForTimeout(1200);await shoot('circle');
await p.evaluate(()=>{__snd.opening.paused=false;__snd.opening.skip();});await p.waitForFunction(()=>__snd.G.state==='play',null,{timeout:60000});await p.waitForTimeout(800);
await p.evaluate(()=>__snd.startRoof());await p.waitForTimeout(300);
for(const [n,ly] of [['S',0],['SW',-Math.PI/4]]){await p.evaluate(ly=>{__snd.G.roofT=9.5;__snd.G.lookYaw=ly;__snd.G.lookPitch=-0.02;},ly);await p.waitForTimeout(700);await shoot(n);}
console.log('errors',errs.slice(0,4));await b.close();})();
