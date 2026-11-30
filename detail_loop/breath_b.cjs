// 4 frames 1 s apart outside: count breath-puff pixels (soft near-white) in the lower centre
const {chromium}=require(process.env.PW||'playwright');const fs=require('fs');const OUT=process.argv[2];fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1280,height:720}});
await p.goto('http://localhost:'+(process.env.PORT||5182)+'/?debug'+(process.env.Q?'&q='+process.env.Q:''));await p.waitForFunction(()=>window.__snd,null,{timeout:120000});await p.waitForTimeout(1500);
await p.evaluate(()=>{__snd.start();});await p.waitForTimeout(5000);
await p.evaluate(()=>{document.getElementById('hud').style.display='none';__snd.player.hidden=true;__snd.tp(-9,-1.6,-1.69,0);__snd.player.pitch=0.0;});
for(let i=0;i<8;i++){await p.waitForTimeout(1000);await p.screenshot({path:`${OUT}/br${i}.png`,clip:{x:400,y:300,width:480,height:300}});}
await b.close();})();
