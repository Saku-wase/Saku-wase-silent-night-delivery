const {chromium}=require('/opt/node-tools/node_modules/playwright');
const port=process.argv[2]||5240;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial`);await p.waitForFunction(()=>window.__snd&&__snd.ready,null,{timeout:300000});
await p.evaluate(()=>{__snd.city.freeze=41;__snd.start();});
await p.waitForFunction(()=>__snd.opening.active,null,{timeout:60000});
await p.evaluate(()=>{__snd.opening.paused=true;__snd.opening.t=26;});await p.waitForTimeout(1500);
const r=await p.evaluate(()=>{const S=__snd,T=S.THREE,cam=S.camera,cols=S.level.colliders;cam.updateMatrixWorld(true);
 const GX0=-300,GZ0=-300,N=600,blk=new Uint8Array(N*N),R=.35;
 for(const c of cols){ if(c.y0>1.7||c.y1<.3)continue; const i0=Math.max(0,Math.floor(c.x0-R-GX0)),i1=Math.min(N-1,Math.floor(c.x1+R-GX0)),j0=Math.max(0,Math.floor(c.z0-R-GZ0)),j1=Math.min(N-1,Math.floor(c.z1+R-GZ0)); for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)blk[j*N+i]=1; }
 const seen=new Uint8Array(N*N), st=[[Math.floor(-9-GX0),Math.floor(-1.6-GZ0)]]; seen[st[0][1]*N+st[0][0]]=1;
 while(st.length){const [i,j]=st.pop(); for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b2=j+dj; if(a<0||b2<0||a>=N||b2>=N||seen[b2*N+a]||blk[b2*N+a])continue; seen[b2*N+a]=1; st.push([a,b2]);}}
 const city=S.scene.getObjectByName('cityscape'); const rc=new T.Raycaster(); const o=[];
 const cp=cam.getWorldPosition(new T.Vector3()).toArray().map(v=>+v.toFixed(1));
 for(const py of [330,380,430,480])for(const px of [100,300,480,650]){ rc.setFromCamera({x:px/480-1,y:1-py/270},cam);
   const d=rc.ray.direction, p0=rc.ray.origin; const t=(-.3-p0.y)/d.y; if(!(t>0)){o.push([px,py,'sky']);continue;} const x=p0.x+d.x*t,z=p0.z+d.z*t;
   const hit=rc.intersectObjects(S.scene.children.filter(c=>c!==city),true).filter(h=>h.object.type==='Mesh'&&h.object.visible)[0];
   const i=Math.floor(x-GX0),j=Math.floor(z-GZ0); const rs=i>=0&&j>=0&&i<N&&j<N?(seen[j*N+i]?'REACH':blk[j*N+i]?'blocked':'unreached'):'off';
   o.push([px,py,+x.toFixed(0),+z.toFixed(0),rs,hit?hit.object.name||hit.object.type:'-']); }
 return {cp,o}; });
console.log(JSON.stringify(r));await b.close();})();
