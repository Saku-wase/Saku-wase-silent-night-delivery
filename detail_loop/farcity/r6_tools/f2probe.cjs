// node f2probe.cjs <port>  F2 step 0: where does the open snow of roof SW and op_approach lie, who owns it, is it walkable (flood fill over level.colliders from the street spawn)
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const port=process.argv[2]||5240;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial`);await p.waitForFunction(()=>window.__snd&&__snd.ready,null,{timeout:300000});
await p.evaluate(()=>{__snd.city.freeze=41;__snd.start();});await p.waitForTimeout(2500);await p.evaluate(()=>__snd.opening.skip());await p.waitForFunction(()=>__snd.G.state==='play',null,{timeout:60000});await p.waitForTimeout(800);
const res=await p.evaluate(()=>{
 const S=__snd,T=S.THREE,cols=S.level.colliders; let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const c of cols){x0=Math.min(x0,c.x0);x1=Math.max(x1,c.x1);z0=Math.min(z0,c.z0);z1=Math.max(z1,c.z1);}
 // flood fill on a 1 m grid from the spawn
 const GX0=-300,GZ0=-300,N=600,blk=new Uint8Array(N*N),R=.35;
 for(const c of cols){ if(c.y0>1.7||c.y1<.3)continue; const i0=Math.max(0,Math.floor(c.x0-R-GX0)),i1=Math.min(N-1,Math.floor(c.x1+R-GX0)),j0=Math.max(0,Math.floor(c.z0-R-GZ0)),j1=Math.min(N-1,Math.floor(c.z1+R-GZ0)); for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)blk[j*N+i]=1; }
 const seen=new Uint8Array(N*N), st=[]; const sx=Math.floor(-9-GX0),sz=Math.floor(-1.6-GZ0); st.push([sx,sz]); seen[sz*N+sx]=1; let n=0;
 while(st.length){const [i,j]=st.pop(); n++; for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b2=j+dj; if(a<0||b2<0||a>=N||b2>=N||seen[b2*N+a]||blk[b2*N+a])continue; seen[b2*N+a]=1; st.push([a,b2]);}}
 const reach=(x,z)=>{const i=Math.floor(x-GX0),j=Math.floor(z-GZ0); return i>=0&&j>=0&&i<N&&j<N?(seen[j*N+i]?'reach':blk[j*N+i]?'blocked':'unreached'):'off';};
 S.startRoof(); const cam=S.camera;
 const out={colBox:[x0,x1,z0,z1],reachCells:n,pts:[]};
 return {S:null,out,reachFn:null};
});
console.log(JSON.stringify(res.out));
// second pass: per view, ray-cast pixels onto the ground plane
const probe=async(label,setup,pix)=>{await p.evaluate(setup);await p.waitForTimeout(900);
 return await p.evaluate(([label,pix])=>{const S=__snd,T=S.THREE,cam=S.camera,cols=S.level.colliders;cam.updateMatrixWorld(true);
  const GX0=-300,GZ0=-300,N=600,blk=new Uint8Array(N*N),R=.35;
  for(const c of cols){ if(c.y0>1.7||c.y1<.3)continue; const i0=Math.max(0,Math.floor(c.x0-R-GX0)),i1=Math.min(N-1,Math.floor(c.x1+R-GX0)),j0=Math.max(0,Math.floor(c.z0-R-GZ0)),j1=Math.min(N-1,Math.floor(c.z1+R-GZ0)); for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)blk[j*N+i]=1; }
  const seen=new Uint8Array(N*N), st=[[Math.floor(-9-GX0),Math.floor(-1.6-GZ0)]]; seen[st[0][1]*N+st[0][0]]=1;
  while(st.length){const [i,j]=st.pop(); for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b2=j+dj; if(a<0||b2<0||a>=N||b2>=N||seen[b2*N+a]||blk[b2*N+a])continue; seen[b2*N+a]=1; st.push([a,b2]);}}
  const city=S.scene.getObjectByName('cityscape'); const rc=new T.Raycaster(); const o=[];
  for(const [px,py] of pix){ rc.setFromCamera({x:px/480-1,y:1-py/270},cam);
   const d=rc.ray.direction, p0=rc.ray.origin; const t=(-.3-p0.y)/d.y; if(!(t>0)){o.push([px,py,'sky']);continue;} const x=p0.x+d.x*t,z=p0.z+d.z*t;
   const hit=rc.intersectObjects(S.scene.children.filter(c=>c!==city),true).filter(h=>h.object.type==='Mesh'&&h.object.visible)[0];
   const i=Math.floor(x-GX0),j=Math.floor(z-GZ0); const rs=i>=0&&j>=0&&i<N&&j<N?(seen[j*N+i]?'REACH':blk[j*N+i]?'blocked':'unreached'):'off';
   o.push([px,py,+x.toFixed(1),+z.toFixed(1),+t.toFixed(0),rs,hit?hit.object.name||hit.object.parent&&hit.object.parent.name||hit.object.type:'-']); }
  return o; },[label,pix]);};
const pix=[];for(const y of [400,450,500,525])for(const x of [120,320,520,720])pix.push([x,y]);
const r1=await probe('SW',()=>{__snd.startRoof();__snd.G.roofT=9.5;__snd.G.lookYaw=-Math.PI/4;__snd.G.lookPitch=-0.02;},pix);
console.log('roofSW',JSON.stringify(r1));
await b.close();console.log('errors',errs.slice(0,4));})();
