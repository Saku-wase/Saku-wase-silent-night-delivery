const {chromium}=require('/opt/node-tools/node_modules/playwright');
const S='/tmp/claude-0/-home-user-saku-wase-silent-night-delivery/2d5c1803-429c-5713-8ca4-459dd1788a2d/scratchpad/farcity/';
const port=process.argv[2],tag=process.argv[3];
const V=[['lane',-9,-1.6,-1.69,0.12],['main',12,-2.3,-1.5708,0.1],['shops',2,-1.4,-0.6,0.15]];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial`);await p.waitForFunction(()=>window.__snd&&__snd.ready,null,{timeout:300000});
await p.evaluate(()=>__snd.start());await p.waitForTimeout(2500);await p.evaluate(()=>__snd.opening.skip());await p.waitForFunction(()=>__snd.G.state==='play',null,{timeout:60000});await p.waitForTimeout(2500);
await p.evaluate(()=>{document.getElementById('hud').style.display='none';__snd.player.hidden=true;__snd.G.openLock=null;});
for(const [n,x,z,yaw,pitch] of V){await p.evaluate(([x,z,yaw,pitch])=>{__snd.child.timer=9999;__snd.tp(x,z,yaw,0);__snd.player.pitch=pitch;},[x,z,yaw,pitch]);await p.waitForTimeout(2500);await p.screenshot({path:S+'st_'+tag+'_'+n+'.png'});}
await b.close();})();
