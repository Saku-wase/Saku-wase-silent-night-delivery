const {chromium}=require('/opt/node-tools/node_modules/playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
await p.goto('http://localhost:5230/?debug&nolock&q=medium&notutorial');await p.waitForFunction(()=>window.__snd&&__snd.ready,null,{timeout:300000});
await p.evaluate(()=>{__snd.city.freeze=41;__snd.start();});await p.waitForTimeout(2500);await p.evaluate(()=>__snd.opening.skip());await p.waitForFunction(()=>__snd.G.state==='play',null,{timeout:60000});await p.waitForTimeout(800);
await p.evaluate(()=>__snd.startRoof());await p.waitForTimeout(300);
const views=[['S',0],['E',Math.PI/2],['WNW',-2.05],['W',-Math.PI/2],['SW',-Math.PI/4],['SE',Math.PI/4]];
const out={};
for(const [n,ly] of views){await p.evaluate(ly=>{__snd.G.roofT=9.5;__snd.G.lookYaw=ly;__snd.G.lookPitch=-0.02;},ly);await p.waitForTimeout(700);
 out[n]=await p.evaluate(()=>{const S=__snd,T=S.THREE,c=S.camera,P=S.city.stats.lifePos,W=960,H=540;const v=new T.Vector3();
  const pr=(x,y,z)=>{v.set(x,y,z).project(c);return v.z<1&&v.z>-1?[(v.x*.5+.5)*W,(1-(v.y*.5+.5))*H]:null;};
  const wid=(x,y,z,m)=>{const a=pr(x,y,z);if(!a)return 0;const cw=new T.Vector3().setFromMatrixColumn(c.matrixWorld,0);const b2=pr(x+cw.x*m,y+cw.y*m,z+cw.z*m);return b2?Math.abs(b2[0]-a[0]):0;};
  const vis=(a)=>a&&a[0]>0&&a[0]<W&&a[1]>135&&a[1]<440;
  const r={wash30:0,cart6:0,fig:0,door:0,shop:0};
  for(const [x,y,z,sp] of P.wash){const a=pr(x,y,z);if(vis(a)&&wid(x,y,z,sp)>=30)r.wash30++;}
  for(const [x,y,z] of P.cart){const a=pr(x,y,z);if(vis(a)&&wid(x,y,z,3.1)>=6)r.cart6++;}
  for(const [x,y,z] of P.fig){const a=pr(x,y,z);if(vis(a))r.fig++;}
  for(const [x,y,z] of P.door){const a=pr(x,y,z);if(vis(a))r.door++;}
  for(const [x,y,z] of P.shop){const a=pr(x,y,z);if(vis(a)&&wid(x,y,z,15)>=20)r.shop++;}
  return r;});}
console.log(JSON.stringify(out));await b.close();})();
