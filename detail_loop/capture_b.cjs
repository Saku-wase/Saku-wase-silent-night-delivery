// node capture.js <outdir> [raw]   — fixed set of views used by every round's judges
const {chromium}=require(process.env.PW||'playwright');const fs=require('fs');
const OUT=process.argv[2];const RAW=process.argv[3]==='raw';fs.mkdirSync(OUT,{recursive:true});
const EXT=[['ext_arch',-20.2,-2.3,0,-1.5708,0.08],['ext_lane',-9,-1.6,0,-1.69,0.12],['ext_up',-1,-2.8,0,-1.92,0.75],['ext_house',-3.5,-3.4,0,-2.32,0.22],['ext_far',12,-2.3,0,-1.5708,0.1],['ext_shops',2,-1.4,0,-0.6,0.15]];
const INT=[['int_parlour',3.9,5.0,0, 1.4,0.7,1.8],['int_hall',5.0,0.8,0, 5.3,1.2,6],['int_dining',7.1,0.8,0, 8.9,0.6,2.9],['int_kitchen',7.2,7.0,0, 7.9,0.9,10.7],['int_study',3.6,6.2,0, 1.5,1.0,9.5],['int_nursery',1.2,3.0,2.9, 3.12,3.3,4.78],['int_playroom',3.6,7.0,2.9, 1.0,3.6,8.5],['int_landing',5.0,1.2,2.9, 5.2,3.9,8]];
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1280,height:720}});
p.on('pageerror',e=>console.log('PAGEERR',e.message));p.on('console',m=>{if(m.type()==='error'||/shader|THREE.WebGL/i.test(m.text()))console.log('CONSOLE',m.text().slice(0,300));});
await p.goto('http://localhost:'+(process.env.PORT||5182)+'/?debug'+(RAW?'&nograde':'')+(process.env.Q?'&q='+process.env.Q:''));await p.waitForFunction(()=>window.__snd,null,{timeout:120000});await p.waitForTimeout(1500);
await p.evaluate(()=>{__snd.start();});await p.waitForTimeout(6000);
await p.evaluate(()=>{document.getElementById('hud').style.display='none';__snd.player.hidden=true;});
for(const [n,x,z,y,yaw,pitch] of EXT){await p.evaluate(([x,z,y,yaw,pitch])=>{__snd.tp(x,z,yaw,y);__snd.player.pitch=pitch;__snd.player.crouch=false;},[x,z,y,yaw,pitch]);await p.waitForTimeout(1500);await p.screenshot({path:`${OUT}/${n}.png`});}
if(process.env.EXT_ONLY){await b.close();return;}
await p.evaluate(()=>__snd.inside());await p.waitForFunction(()=>__snd.G.phase==='inside'&&__snd.G.state==='play',null,{timeout:90000});await p.waitForTimeout(5000);
await p.evaluate(()=>{document.getElementById('hud').style.display='none';__snd.child.timer=9999;__snd.player.hidden=true;});
for(const [n,x,z,y,lx,ly,lz] of INT){await p.evaluate(([x,z,y,lx,ly,lz])=>{const P=__snd.player;__snd.tp(x,z,0,y);P.crouch=false;const ey=y+1.55;P.yaw=Math.atan2(-(lx-x),-(lz-z));P.pitch=Math.atan2(ly-ey,Math.hypot(lx-x,lz-z));},[x,z,y,lx,ly,lz]);await p.waitForTimeout(1800);await p.screenshot({path:`${OUT}/${n}.png`});}
await b.close();})();
