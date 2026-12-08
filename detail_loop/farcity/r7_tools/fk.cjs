const {chromium}=require('/opt/node-tools/node_modules/playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:960,height:540}});
await p.goto(`http://localhost:5272/?debug&nolock&q=medium&notutorial`);await p.waitForFunction(()=>window.__snd&&__snd.ready,null,{timeout:300000});
await p.evaluate(()=>__snd.start());await p.waitForTimeout(2500);await p.evaluate(()=>__snd.opening.skip());await p.waitForFunction(()=>__snd.G.state==='play',null,{timeout:60000});await p.waitForTimeout(1500);
await p.evaluate(()=>{__snd.child.timer=9999;__snd.tp(-9,-1.6,-1.69,0);});await p.waitForTimeout(1500);
console.log(await p.evaluate(()=>({fk:__snd.post.uniforms.farKeep.value,y:__snd.camera.position.y,st:__snd.G.state,float:__snd.post.floating})));
await b.close();})();
