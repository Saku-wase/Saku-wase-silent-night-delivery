const {chromium}=require('/opt/node-tools/node_modules/playwright');
// node detail_loop/q.cjs "<js expression>" [in]  - evaluates JS in the live build (Vite :5180); "in" = inside the house first. T = three.
const JS=process.argv[2]; const INSIDE=process.argv[3]==="in";
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:640,height:360}});p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.goto('http://localhost:5180/?debug');await p.waitForFunction(()=>window.__snd,null,{timeout:120000});await p.waitForTimeout(1500);
await p.evaluate(()=>{__snd.start();});await p.waitForTimeout(6000);
await p.evaluate(async()=>{window.T=await import('/node_modules/three/build/three.module.js');});
if(INSIDE){await p.evaluate(()=>__snd.inside());await p.waitForFunction(()=>__snd.G.phase==='inside'&&__snd.G.state==='play',null,{timeout:90000});await p.waitForTimeout(3000);}
console.log(await p.evaluate(JS));await b.close();})();
