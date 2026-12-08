// node shott.cjs port tag t1,t2,...  : opening frames at given opening times (paused)
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const [port,tag,ts]=[process.argv[2],process.argv[3],(process.argv[4]||'31').split(',').map(Number)];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial`);await p.waitForFunction(()=>window.__snd&&__snd.ready,null,{timeout:300000});
await p.evaluate(()=>{__snd.city.freeze=41;__snd.start();});await p.waitForFunction(()=>__snd.opening.active,null,{timeout:60000});
await p.evaluate(()=>{__snd.opening.paused=true;});
for(const t of ts){await p.evaluate(t=>{__snd.opening.t=t;},t);await p.waitForTimeout(1500);await p.screenshot({path:`${tag}_t${t}.png`});}
console.log('errors',errs.slice(0,3));await b.close();})();
