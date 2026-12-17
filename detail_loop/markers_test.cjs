// Marker + line-of-sight tests. Needs dev server: node detail_loop/markers_test.cjs [port] [shotdir]
const {chromium}=require(process.env.PW||'/opt/node-tools/node_modules/playwright/index.js');
const port=process.argv[2]||5206, shots=process.argv[3]||'/tmp';
(async()=>{const b=await chromium.launch();
const p=await b.newPage({viewport:{width:960,height:540}});
p.on('pageerror',e=>console.log('PAGEERR',e.message));p.on('crash',()=>console.log('PAGE CRASH'));p.on('close',()=>console.log('page closed'));b.on('disconnected',()=>console.log('browser disconnected'));
await p.goto(`http://localhost:${port}/?debug`);await p.waitForFunction(()=>window.__snd&&window.__snd.ready,null,{timeout:180000});
let fails=0;
// poll a page-side condition (swiftshader frame rates vary: a fixed wait made 'inside room: tree marker works' flaky); resolves true/false after at most `ms`
const until=async(fn,arg,ms=9000)=>{const t0=Date.now();let v=false;while(Date.now()-t0<ms){v=await p.evaluate(fn,arg);if(v)return v;await p.waitForTimeout(250);}return v;};
const ok=(c,m)=>{console.log(c?'PASS':'FAIL',m);if(!c)fails++;};
await p.evaluate(()=>{__snd.start();});await p.waitForTimeout(2500);
{const st=await p.evaluate(()=>[__snd.G.state,__snd.mk.on,__snd.mk.debug().every(m=>m.a===0&&!m.want),document.getElementById('hud').hidden]);
 console.log('opening state',JSON.stringify(st));ok(st[0]==='opening'&&st[1]===false&&st[2],'markers off while opening runs');
 await p.evaluate(()=>__snd.opening.skip());await p.waitForFunction(()=>__snd.G.state==='play',null,{timeout:60000});await p.waitForTimeout(1500);
 ok(await p.evaluate(()=>__snd.mk.on===!__snd.G.openLock),'after skip markers follow the radio input-lock (off while locked)');
 await p.evaluate(()=>{__snd.G.openLock=null;__snd.player.frozen=false;});await p.waitForTimeout(800);
 ok(await p.evaluate(()=>__snd.mk.on===true),'markers active once the lock is released');}
const stats=()=>p.evaluate(()=>{const R=__snd.renderer;return {progs:R.info.programs.length};});
const calls=()=>p.evaluate(()=>new Promise(res=>{const R=__snd.renderer;R.info.autoReset=false;requestAnimationFrame(()=>{R.info.reset();requestAnimationFrame(()=>{const c=R.info.render.calls;R.info.autoReset=true;res(c);});});}));
// face a world point from (x,z) standing on floor y
const face=async(x,z,y,tx,ty,tz,wt=2500)=>{await p.evaluate(([x,z,y,tx,ty,tz])=>{__snd.child.timer=9999;__snd.tp(x,z,0,y);},[x,z,y,tx,ty,tz]);await p.waitForTimeout(120);
  await p.evaluate(([tx,ty,tz])=>{const c=__snd.camera.position,dx=tx-c.x,dy=ty-c.y,dz=tz-c.z;__snd.player.yaw=Math.atan2(-dx,-dz);__snd.player.pitch=Math.atan2(dy,Math.hypot(dx,dz));},[tx,ty,tz]);await p.waitForTimeout(wt);};
// ---- shader programs / draw calls: markers off vs on
await p.evaluate(()=>__snd.inside());await p.waitForFunction(()=>__snd.G.phase==='inside'&&__snd.G.state==='play',null,{timeout:90000});await p.waitForTimeout(3000);
const pos=await p.evaluate(()=>{const m=__snd.level.interact.find(o=>o.userData.action==='tree');const b=new __snd.THREE.Box3().setFromObject(m),c=b.getCenter(new __snd.THREE.Vector3());return [c.x,c.y,c.z];});
let spot=[pos[0]+0.2,pos[2]+4.2];for(const [dx,dz] of [[0,3.6],[0,3],[1.2,3],[-1.2,3],[0,2.4]]){await face(pos[0]+dx,pos[2]+dz,0,pos[0],pos[1]+0.3,pos[2],1500);const w=await p.evaluate(()=>__snd.mk.debug().some(m=>m.label==='クリスマスツリー'&&m.a>0.9));if(w){spot=[pos[0]+dx,pos[2]+dz];break;}}
console.log('tree spot',spot);
let mk=await p.evaluate(()=>__snd.mk.debug());console.log('markers near tree',JSON.stringify(mk));
const tree=mk.find(m=>m.label==='クリスマスツリー');
ok(tree&&tree.want&&tree.a>0.9,'marker visible when facing tree');
const on=[await stats(),await calls()];
await p.screenshot({path:`${shots}/mk_tree.png`});
await p.evaluate(()=>{document.getElementById('markers').style.display='none';});
const off=[await stats(),await calls()];
await p.evaluate(()=>{document.getElementById('markers').style.display='';});
ok(on[0].progs===off[0].progs,`programs unchanged markers on/off (${on[0].progs}/${off[0].progs})`);
ok(Math.abs(on[1]-off[1])<=2,`draw calls unchanged markers on/off (${on[1]}/${off[1]})`);
await face(spot[0],spot[1],0,spot[0],1.5,spot[1]+13);
mk=await p.evaluate(()=>__snd.mk.debug());ok(mk.every(m=>m.a<0.01),'all markers hidden when turned away');
// ---- window pose: street side of the front bay window vs inside the room (tree at ~2.9,1.5, curtain hide at 1.8,0.32)
await face(0.9,-1.3,0,2.9,0.9,1.5,2200);
{const r=await p.evaluate(()=>({tree:__snd.mk.debug().some(m=>m.label==='クリスマスツリー'&&m.want),hit:__snd.G.hitObj&&__snd.G.hitObj.userData.action,prompt:!document.getElementById('prompt').hidden}));console.log('outside window',JSON.stringify(r));ok(!r.tree,'outside at window: no tree marker');}
await face(1.8,-0.9,0,1.8,1.4,0.32,900);
{const r=await p.evaluate(()=>({hit:__snd.G.hitObj&&__snd.G.hitObj.userData.action,prompt:!document.getElementById('prompt').hidden}));console.log('outside at curtain',JSON.stringify(r));ok(r.hit!=='hide'&&!r.prompt,'outside at window: no curtain hide prompt');await p.screenshot({path:`${shots}/mk_window_out.png`});}
await face(1.8,1.5,0,1.8,1.4,0.32,900);
ok(await until(()=>__snd.G.hitObj&&__snd.G.hitObj.userData.action==='hide'),'inside room: curtain hide works');
await face(2.9,3.6,0,2.9,0.5,1.5,2200);
ok(await until(()=>__snd.mk.debug().some(m=>m.label==='クリスマスツリー'&&m.want&&m.a>0.9)),'inside room: tree marker works');
await p.screenshot({path:`${shots}/mk_window_in.png`});
// ---- occluded marker: other side of the wall (dining mantel note clue 1, wall at x~10.6)
await face(11.4,1.3,0,10.45,1.42,1.3);
mk=await p.evaluate(()=>__snd.mk.debug());const n1=mk.find(m=>m.label==='母の書き置き');ok(!n1||!n1.want,'clue marker not wanted through a wall');
await face(9.7,1.3,0,10.45,1.42,1.3);
mk=await p.evaluate(()=>__snd.mk.debug());const n2=mk.find(m=>m.label==='母の書き置き');ok(n2&&n2.want,'clue marker wanted from same side');
await p.screenshot({path:`${shots}/mk_clue.png`});
await p.evaluate(()=>{__snd.readClue(1);});await p.waitForTimeout(100);await p.evaluate(()=>{__snd.G.state==='letter'&&document.getElementById('btnLetter').click();});await p.waitForTimeout(300);await p.evaluate(()=>{__snd.G.state==='note'&&document.getElementById('btnNoteLater').click();});await p.waitForTimeout(500);   // the reading picker opens after the letter; 'later' returns to play
await face(7.9,1.3,0,10.45,1.42,1.3);
mk=await p.evaluate(()=>__snd.mk.debug());const n3=mk.find(m=>m.label==='母の書き置き');
const op=await p.evaluate(()=>parseFloat(document.querySelector('#markers .mk.done')?.style.opacity||'0'));console.log(await p.evaluate(()=>JSON.stringify([__snd.G.state,__snd.mk.on,__snd.mk.focus,__snd.mk.debug()])));console.log([...await p.evaluate(()=>[...document.querySelectorAll('#markers .mk')].map(e=>e.className+'|'+e.getAttribute('style')))].join('\n'));
ok(n3&&n3.done&&n3.want,'examined clue marker kept and flagged done');ok(op>0.3&&op<0.4,'done marker opacity ~0.35 ('+op+')');
await p.screenshot({path:`${shots}/mk_done.png`});
await face(11.4,1.3,0,10.45,1.42,1.3,600);
ok(await p.evaluate(()=>__snd.G.hitObj===null||__snd.G.hitObj.userData.action!=='clue'),'clue not interactable through the dining wall (hitObj)');
await face(9.9,1.3,0,10.45,1.42,1.3,600);
ok(await p.evaluate(()=>__snd.G.hitObj&&__snd.G.hitObj.userData.action==='clue'),'same clue interactable from the room side');
// ---- interaction line of sight, every interactable
const names=process.env.SKIPLOOP?[]:await p.evaluate(()=>__snd.level.interact.map((m,i)=>[i,m.userData.action]).filter(([i,a])=>!['front_out','house2','ladder','ladder_take','hide_barrel','inspect_plate','inspect_box'].includes(a)));
const res=[];
for(const [i,a] of names){try{res.push(await p.evaluate(async(i)=>{const S=__snd,T=S.THREE,sleep=(ms)=>new Promise(r=>setTimeout(r,ms)),rc=new T.Raycaster();
  const m=S.level.interact[i],box=new T.Box3().setFromObject(m),c=box.getCenter(new T.Vector3()),fy=c.y>3.5?4.4:0;
  let cl=0,clearOk=0,bl=0,blockOk=0;
  for(let k=0;k<8;k++){const ang=k/8*6.283,x=c.x+Math.sin(ang)*1.3,z=c.z+Math.cos(ang)*1.3;
    if(x<0.3||x>11.7||z<0.3||z>11.7)continue;
    S.child.timer=9999;S.tp(x,z,0,fy);await sleep(50);const cp=S.camera.position;
    S.player.yaw=Math.atan2(-(c.x-cp.x),-(c.z-cp.z));S.player.pitch=Math.atan2(c.y-cp.y,Math.hypot(c.x-cp.x,c.z-cp.z));await sleep(110);
    const cp2=S.camera.position.clone(),d=c.clone().sub(cp2),dist=d.length();d.normalize();rc.set(cp2,d);rc.far=dist-0.5;const oh=rc.intersectObjects([...S.level.occluders,...S.level.glass],false);const blocked=oh.length>0&&box.distanceToPoint(oh[0].point)>0.6;   // occluders touching the target itself (own leaf / furniture) do not count as a wall
    if(dist>2.0)continue;const got=S.G.hitObj===m;
    if(!blocked){cl++;if(got)clearOk++;}else{bl++;if(!got)blockOk++;}
  }
  return {a:m.userData.action,l:m.userData.label,cl,clearOk,bl,blockOk};},i));}catch(e){console.log('ERR',a,e.message.slice(0,80));fails++;if(/closed|crash|Target/.test(e.message))break;}}
let bad=0;for(const r of res){const good=r.clearOk>0||r.cl===0, blk=r.blockOk===r.bl;if(!good||!blk){bad++;console.log('  ',JSON.stringify(r));}}
console.log(`interactables tested: ${res.length}; clear samples usable somewhere: ${res.filter(r=>r.clearOk>0).length}; with clear sample but never usable: ${res.filter(r=>r.cl>0&&!r.clearOk).length}; blocked samples used: ${res.reduce((s,r)=>s+(r.bl-r.blockOk),0)}/${res.reduce((s,r)=>s+r.bl,0)}`);
ok(!process.env.SKIPLOOP?res.length===names.length:true,`all ${names.length} interactables were tested (${res.length}); a browser/page error counts as a failure`);
ok(res.every(r=>r.blockOk===r.bl),'no interactable usable through a wall');
ok(res.every(r=>r.cl===0||r.clearOk>0),'every interactable usable from a clear spot');
console.log(JSON.stringify(res.map(r=>[r.a,r.cl,r.clearOk,r.bl,r.blockOk])));
console.log('fails',fails);await b.close();})();
