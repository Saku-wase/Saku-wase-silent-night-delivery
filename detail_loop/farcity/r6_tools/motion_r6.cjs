// node motion_r6.cjs <port>  T4: for roof S, roof SW and op_circle shoot the town at uTime 41.0 / 41.5 / 42.0 / 44.0 (city.freeze stepped: lamps, windows, smoke, trains all run from uTime) -> 2x2 strip + |f44-f41| x8 heatmap + changed-pixel stats
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const S='/tmp/claude-0/-home-user-saku-wase-silent-night-delivery/2d5c1803-429c-5713-8ca4-459dd1788a2d/scratchpad/farcity/';
const port=process.argv[2]||5240;const TS=[41,41.5,42,44];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial`);await p.waitForFunction(()=>window.__snd&&__snd.ready,null,{timeout:300000});
await p.evaluate(()=>{__snd.city.freeze=41;__snd.start();});await p.waitForFunction(()=>__snd.opening.active,null,{timeout:60000});
await p.evaluate(()=>{__snd.opening.paused=true;__snd.opening.t=10;});
const shoot=async(view)=>{for(let i=0;i<4;i++){await p.evaluate(t=>{__snd.city.freeze=t;},TS[i]);await p.waitForTimeout(900);await p.screenshot({path:`${S}r6_mot_${view}_${i}.png`});}};
await p.waitForTimeout(1200);await shoot('circle');
await p.evaluate(()=>{__snd.opening.paused=false;__snd.opening.skip();});await p.waitForFunction(()=>__snd.G.state==='play',null,{timeout:60000});await p.waitForTimeout(800);
await p.evaluate(()=>__snd.startRoof());await p.waitForTimeout(300);
for(const [n,ly] of [['S',0],['SW',-Math.PI/4]]){await p.evaluate(ly=>{__snd.G.roofT=9.5;__snd.G.lookYaw=ly;__snd.G.lookPitch=-0.02;},ly);await p.waitForTimeout(700);await shoot(n);}
console.log('errors',errs.slice(0,4));await b.close();})();
