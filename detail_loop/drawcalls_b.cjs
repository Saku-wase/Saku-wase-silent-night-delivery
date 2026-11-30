const {chromium}=require(process.env.PW||'playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:960,height:540}});
await p.goto('http://localhost:5182/?debug');await p.waitForFunction(()=>window.__snd,null,{timeout:120000});await p.waitForTimeout(1500);
await p.evaluate(()=>{__snd.start();});await p.waitForTimeout(6000);
const m=async(n)=>{const r=await p.evaluate(()=>new Promise(res=>{const R=__snd.renderer;R.info.autoReset=false;requestAnimationFrame(()=>{R.info.reset();requestAnimationFrame(()=>{const i=R.info.render;const o={calls:i.calls,tris:i.triangles};R.shadowMap.autoUpdate=false;R.info.reset();requestAnimationFrame(()=>{requestAnimationFrame(()=>{o.callsNoShadow=R.info.render.calls;R.shadowMap.autoUpdate=true;R.info.autoReset=true;res(o);});R.info.reset();});});});}));console.log(n,JSON.stringify(r));};
for(const [n,x,z,yaw] of [['ext_lane',-9,-1.6,-1.69],['ext_far',12,-2.3,-1.5708]]){await p.evaluate(([x,z,yaw])=>{__snd.tp(x,z,yaw,0);},[x,z,yaw]);await p.waitForTimeout(1200);await m(n);}
const c=await p.evaluate(()=>{const sh=[];let cast=0;__snd.scene.traverse(o=>{if(o.isLight&&o.castShadow)sh.push(o.type+':'+o.visible);if(o.isMesh&&o.castShadow)cast++;});return {sh,cast};});console.log('scene',JSON.stringify(c));
await p.evaluate(()=>__snd.inside());await p.waitForFunction(()=>__snd.G.phase==='inside'&&__snd.G.state==='play',null,{timeout:90000});await p.waitForTimeout(4000);
for(const [n,x,z,y] of [['int_parlour',3.9,5.0,0],['int_kitchen',7.2,7.0,0]]){await p.evaluate(([x,z,y])=>{__snd.child.timer=9999;__snd.tp(x,z,0,y);},[x,z,y]);await p.waitForTimeout(1200);await m(n);}
await b.close();})();
