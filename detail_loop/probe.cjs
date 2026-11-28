const {chromium}=require('/opt/node-tools/node_modules/playwright');
const EXT=[['ext_arch',-20.2,-2.3,0,-1.5708,0.08],['ext_lane',-9,-1.6,0,-1.69,0.12],['ext_up',-1,-2.8,0,-1.92,0.75],['ext_house',-3.5,-3.4,0,-2.32,0.22],['ext_far',12,-2.3,0,-1.5708,0.1],['ext_shops',2,-1.4,0,-0.6,0.15]];
const INT=[['int_parlour',3.9,5.0,0, 1.4,0.7,1.8],['int_hall',5.0,0.8,0, 5.3,1.2,6],['int_dining',7.1,0.8,0, 8.9,0.6,2.9],['int_kitchen',7.2,7.0,0, 7.9,0.9,10.7],['int_study',3.6,6.2,0, 1.5,1.0,9.5],['int_nursery',1.2,3.0,2.9, 3.12,3.3,4.78],['int_playroom',3.6,7.0,2.9, 1.0,3.6,8.5],['int_landing',5.0,1.2,2.9, 5.2,3.9,8]];
const PICK=JSON.parse(process.argv[2]||'{}');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:640,height:360}});
p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.goto('http://localhost:5180/?debug');await p.waitForFunction(()=>window.__snd,null,{timeout:120000});await p.waitForTimeout(1500);
await p.evaluate(()=>{__snd.start();});await p.waitForTimeout(6000);
await p.evaluate(async()=>{window.T=await import('/node_modules/three/build/three.module.js');
 window.desc=(o)=>{const m=Array.isArray(o.material)?o.material[0]:o.material;const c=m&&m.color?m.color.getHexString():'';let n=[];let q=o;while(q&&n.length<4){n.push(q.name||q.type);q=q.parent;}return `${n.join('<')}|${o.geometry&&o.geometry.type}|c${c}|map:${m&&m.map?(m.map.image&&m.map.image.width)||1:0}|vc${m&&m.vertexColors?1:0}`;};
 window.cast=(sx,sy)=>{const rc=new T.Raycaster();rc.setFromCamera({x:sx,y:sy},__snd.camera);const hs=rc.intersectObject(__snd.scene,true).filter(h=>{let q=h.object;while(q){if(!q.visible)return false;q=q.parent;}return true;}).filter(h=>h.object.type!=='Points'&&h.object.type!=='Sprite'&&!(h.object.material&&h.object.material.transparent&&h.object.material.depthWrite===false));return hs[0];};
 window.vis=(x,y,z)=>{const cam=__snd.camera;cam.updateMatrixWorld();const v=new T.Vector3(x,y,z);const d=v.distanceTo(cam.getWorldPosition(new T.Vector3()));const s=v.clone().project(cam);if(Math.abs(s.x)>1||Math.abs(s.y)>1||s.z>1)return 'OFF('+s.x.toFixed(2)+','+s.y.toFixed(2)+')';const h=cast(s.x,s.y);const px=Math.round((s.x+1)/2*1280),py=Math.round((1-s.y)/2*720);const sky=h&&h.object.geometry.type==='CylinderGeometry'&&h.distance>60;return (h&&!sky&&h.distance<d-0.4?'HID by '+desc(h.object)+' @'+h.distance.toFixed(1)+' pt '+h.point.toArray().map(v=>v.toFixed(2)).join(','):'VISIBLE')+` px(${px},${py})`;};
});
const pose=async(e)=>{await p.evaluate(([x,z,y,yaw,pitch])=>{__snd.tp(x,z,yaw,y);__snd.player.pitch=pitch;__snd.player.crouch=false;},e.slice(1));await p.waitForTimeout(400);await p.evaluate(()=>{const c=__snd.camera;c.updateMatrixWorld(true);});};
for(const e of EXT){ if(PICK.only&&!PICK.only.includes(e[0]))continue; await pose(e);
 const r=await p.evaluate(([grid,pts,pix])=>{let out='';if(grid){for(let j=0;j<12;j++){let row='';for(let i=0;i<24;i++){const h=cast(-1+(i+.5)/12,1-(j+.5)/6);row+=h?(h.point.y>8?'^':h.point.y>5?'=':'#'):'.';}out+=row+'\n';}}
  (pts||[]).forEach(q=>out+=JSON.stringify(q)+' '+vis(...q)+'\n');
  (pix||[]).forEach(([px,py])=>{const h=cast(px/640-1,1-py/360);out+=`pix ${px},${py}: `+(h?desc(h.object)+' at '+h.point.toArray().map(v=>v.toFixed(2)).join(','):'SKY')+'\n';});return out;},[PICK.grid,(PICK.pts||{})[e[0]],(PICK.pix||{})[e[0]]]);
 console.log('== '+e[0]+'\n'+r);}
if(PICK.int){await p.evaluate(()=>__snd.inside());await p.waitForFunction(()=>__snd.G.phase==='inside'&&__snd.G.state==='play',null,{timeout:90000});await p.waitForTimeout(3000);
 await p.evaluate(()=>{__snd.child.timer=9999;});
 for(const [n,x,z,y,lx,ly,lz] of INT){ if(!(PICK.int[n]))continue;
  await p.evaluate(([x,z,y,lx,ly,lz])=>{const P=__snd.player;__snd.tp(x,z,0,y);P.crouch=false;const ey=y+1.55;P.yaw=Math.atan2(-(lx-x),-(lz-z));P.pitch=Math.atan2(ly-ey,Math.hypot(lx-x,lz-z));},[x,z,y,lx,ly,lz]);await p.waitForTimeout(500);
  const r=await p.evaluate((pix)=>{__snd.camera.updateMatrixWorld(true);let out='';pix.forEach(([px,py])=>{const h=cast(px/640-1,1-py/360);out+=`pix ${px},${py}: `+(h?desc(h.object)+' pos '+h.object.getWorldPosition(new T.Vector3()).toArray().map(v=>v.toFixed(2))+' hit '+h.point.toArray().map(v=>v.toFixed(2)).join(','):'none')+'\n';});return out;},PICK.int[n]);
  console.log('== '+n+'\n'+r);}}
await b.close();})();
