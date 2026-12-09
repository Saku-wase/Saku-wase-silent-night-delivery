// node mask8.cjs port tag : roof views S,SW,N with the house shader patched to a flat mask (red = snow-covered roof plane, green = bare roof / mansard slate, black = anything else) -> mask_<tag>_roof<v>.png ; mask8.py counts
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const [port,tag]=[process.argv[2],process.argv[3]];const RY={S:0,SW:-Math.PI/4,N:Math.PI};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
await p.goto(`http://localhost:${port}/?debug&roofmask&nolock&q=medium&notutorial`);await p.waitForFunction(()=>window.__snd&&__snd.ready,null,{timeout:300000});
await p.evaluate(()=>{__snd.city.freeze=41;__snd.start();});await p.waitForFunction(()=>__snd.opening.active,null,{timeout:60000});
await p.waitForTimeout(1500);
await p.evaluate(()=>{__snd.opening.skip();});await p.waitForFunction(()=>__snd.G.state==='play',null,{timeout:60000});await p.waitForTimeout(800);
await p.evaluate(()=>__snd.startRoof());await p.waitForTimeout(300);
await p.evaluate(()=>{__snd.scene.traverse(o=>{if(o.isPoints)o.visible=false;});});
for(const v of Object.keys(RY)){await p.evaluate(ly=>{__snd.G.roofT=9.5;__snd.G.lookYaw=ly;__snd.G.lookPitch=-0.02;},RY[v]);await p.waitForTimeout(1500);await p.screenshot({path:`/tmp/claude-0/-home-user-saku-wase-silent-night-delivery/2d5c1803-429c-5713-8ca4-459dd1788a2d/scratchpad/farcity/mask_${tag}_roof${v}.png`});}
await b.close();})();
