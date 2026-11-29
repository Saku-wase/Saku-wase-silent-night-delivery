// node house_cmp.cjs <outdir> - ext_house shot with normal cull, and with interior forced visible (_vis)
const {chromium}=require(process.env.PW||'playwright');const fs=require('fs');const OUT=process.argv[2];fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1280,height:720}});p.on('pageerror',e=>console.log('PAGEERR',e.message));p.on('console',m=>{if(/error/i.test(m.text()))console.log('CONSOLE',m.text())});
await p.goto('http://localhost:5180/?debug');await p.waitForFunction(()=>window.__snd,null,{timeout:120000});await p.waitForTimeout(1500);
await p.evaluate(()=>{__snd.start();});await p.waitForTimeout(6000);
await p.evaluate(()=>{document.getElementById('hud').style.display='none';__snd.player.hidden=true;__snd.tp(-3.5,-3.4,-2.32,0);__snd.player.pitch=0.22;});await p.waitForTimeout(1500);
await p.screenshot({path:OUT+'/ext_house.png'});
await p.evaluate(()=>{(__snd.farList()||[]).forEach(o=>o.visible=true);Object.defineProperty(__snd.interior,'visible',{get(){return true},set(){}});});await p.waitForTimeout(1500);
await p.screenshot({path:OUT+'/ext_house_vis.png'});await b.close();})();
