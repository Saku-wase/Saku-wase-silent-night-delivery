// DOM overlay in the manner of a Victorian playbill: Tuscan wood type, high-contrast small caps,
// double brass rules, scroll-and-diamond dividers, a cabinet-card photograph for the game over.
import { loadFonts } from './fonts.js';
import { MENU_CSS, titleHTML, pauseHTML, FILTER_SVG } from './menus.js';

// Early-modern restraint: copperplate hairlines, Roman inscriptional capitals, Garamond italics,
// ivory ink on soot, one thread of crimson. No boxes where a rule will do.
const CSS = `
:root{
  --soot:#0b0a09; --ink:#ece4d2; --ivory:#e6dcc4; --mute:#9d937f; --hair:rgba(230,220,196,.38);
  --gold:#b89a5e; --crimson:#9e2b25; --rose:#d9a3a0; --sage:#9fbca5;
  /* Latin: UnifrakturMaguntia only where the type is big (>= 20px); everything small is IM Fell DW Pica */
  --f-black:"UnifrakturMaguntia","Old English Text MT","Textur",serif;
  --f-cap:"IM Fell DW Pica","Zen Old Mincho","Yu Mincho","Hiragino Mincho ProN",Georgia,serif;
  --f-roman:"IM Fell DW Pica","Zen Old Mincho","Yu Mincho","Hiragino Mincho ProN",Georgia,serif;
  --f-sc:"IM Fell DW Pica","Zen Old Mincho","Yu Mincho","Hiragino Mincho ProN",Georgia,serif;
  /* Japanese: Decol for festive moments, Zen Antique for fear and tension, Zen Old Mincho for reading, Tegomin for handwriting */
  --f-jfest:"Kaisei Decol","Yu Mincho","Hiragino Mincho ProN","Noto Serif CJK JP",serif;
  --f-jfear:"Zen Antique","Yu Mincho","Hiragino Mincho ProN","Noto Serif CJK JP",serif;
  --f-jbody:"Zen Old Mincho","Yu Mincho","Hiragino Mincho ProN","Noto Serif CJK JP",serif;
  --f-hand:"New Tegomin","Yu Mincho","Hiragino Mincho ProN","Noto Serif CJK JP",serif;
  color-scheme:dark;
}
html,body{font-synthesis:none;margin:0;height:100%;background:#000;color:var(--ink);font-family:var(--f-jbody);font-weight:500;overflow:hidden}
#stage{position:fixed;inset:0;display:grid;place-items:center;background:#000}
#stage canvas{width:min(100vw,calc(100vh*16/9));height:min(100vh,calc(100vw*9/16));display:block}
.layer{position:fixed;inset:0;pointer-events:none}
.layer.click{pointer-events:auto}
[hidden]{display:none!important}

/* hairline rule with a lozenge, tapering at both ends */
.divider{display:block;width:min(300px,64%);height:14px;margin:0 auto;color:var(--gold)}
.divider svg{width:100%;height:100%;display:block;overflow:visible}
/* a page-like inset frame of two hairlines */
.frame{position:relative;padding:clamp(26px,5vh,52px) clamp(26px,5vw,64px)}
.frame::before,.frame::after{content:"";position:absolute;pointer-events:none}
.frame::before{inset:0;border:1px solid var(--hair)}
.frame::after{inset:6px;border:1px solid rgba(230,220,196,.14)}
.frame .corner{position:absolute;width:22px;height:22px;color:var(--gold);z-index:1}
.frame .corner svg{width:100%;height:100%;display:block}
.frame .c-tl{left:-1px;top:-1px}.frame .c-tr{right:-1px;top:-1px;transform:scaleX(-1)}
.frame .c-bl{left:-1px;bottom:-1px;transform:scaleY(-1)}.frame .c-br{right:-1px;bottom:-1px;transform:scale(-1,-1)}
.eyebrow{font:400 12.5px var(--f-cap);letter-spacing:.34em;color:var(--gold);text-transform:uppercase;margin-right:-.34em}

/* buttons: words between hairlines, lozenges at either side */
button{font:inherit;cursor:pointer;color:var(--ink);background:transparent;border:0;border-top:1px solid var(--hair);border-bottom:1px solid var(--hair);
  padding:10px 30px 9px;display:inline-flex;flex-direction:column;align-items:center;gap:2px;min-width:150px;min-height:44px;justify-content:center;position:relative;transition:background .25s,border-color .25s}
button::before,button::after{content:"";position:absolute;top:50%;width:5px;height:5px;margin-top:-3px;transform:rotate(45deg);background:var(--gold);opacity:.7;transition:opacity .25s}
.qrow{display:flex;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap;margin:10px 0}.qlab{font:500 13px var(--f-jbody);letter-spacing:.14em;color:var(--ink);opacity:.8}.qrow button{min-width:0;padding:6px 16px 5px}.qrow button.on{border-color:var(--gold);background:rgba(190,150,80,.18)}
button::before{left:9px}button::after{right:9px}
button .jp{font:700 15px var(--f-jfest);letter-spacing:.14em;margin-right:-.14em}
#caught button .jp{font-family:var(--f-jfear);font-weight:400}
button .en{font:400 11px var(--f-cap);letter-spacing:.28em;color:var(--mute);margin-right:-.28em;text-transform:uppercase}
button:hover{background:linear-gradient(90deg,transparent,rgba(230,220,196,.07),transparent);border-color:rgba(230,220,196,.7)}
button:hover::before,button:hover::after{opacity:1}
button:active{transform:translateY(1px)}
button:focus-visible{outline:1px solid var(--gold);outline-offset:4px}
button.primary::before,button.primary::after{background:var(--crimson);opacity:1}
button.primary .jp{color:#fff6e6}
.row{display:flex;gap:18px;flex-wrap:wrap;justify-content:center}

/* ---------- HUD ---------- */
.dot{position:absolute;left:50%;top:50%;width:3px;height:3px;margin:-1.5px;background:rgba(236,228,210,.8);border-radius:50%;box-shadow:0 0 0 1px rgba(0,0,0,.45)}
.ring{position:absolute;left:50%;top:50%;width:34px;height:34px;margin:-17px;border-radius:50%;background:conic-gradient(var(--ivory) calc(var(--p)*1turn),rgba(230,220,196,.12) 0);-webkit-mask:radial-gradient(circle,transparent 15.5px,#000 16.5px);mask:radial-gradient(circle,transparent 15.5px,#000 16.5px)}
.prompt{position:absolute;left:50%;top:59%;transform:translateX(-50%);display:flex;align-items:center;gap:12px;white-space:nowrap;
  font:500 clamp(14px,1.45vw,17px) var(--f-jbody);letter-spacing:.06em;padding:6px 22px;background:radial-gradient(ellipse at center,rgba(8,7,6,.7),rgba(8,7,6,0) 72%);text-shadow:0 1px 3px #000}
kbd{font:400 13px var(--f-cap);color:var(--ivory);border:1px solid var(--hair);min-width:24px;height:24px;display:inline-grid;place-items:center;padding:0 6px;box-sizing:border-box;letter-spacing:.06em;background:rgba(10,9,8,.55)}
.tutkey{position:absolute;right:max(22px,3.2vw);top:max(18px,3.4vh);display:flex;align-items:center;gap:10px;white-space:nowrap;font:500 clamp(13px,1.3vw,15px) var(--f-jbody);letter-spacing:.06em;color:var(--ivory);padding:5px 18px;border-top:1px solid var(--hair);border-bottom:1px solid var(--hair);background:rgba(8,7,6,.55);text-shadow:0 1px 3px #000}
#ledger.street .verdict{display:none}
.obj{position:absolute;left:max(22px,3.2vw);top:max(18px,3.4vh);text-shadow:0 1px 3px #000;min-width:230px}
.obj h2{margin:0 0 6px;font:400 12.5px var(--f-cap);letter-spacing:.32em;color:var(--gold);display:flex;align-items:center;gap:10px}
.obj h2::after{content:"";flex:1;max-width:120px;height:1px;background:linear-gradient(90deg,var(--gold),transparent)}
.obj ol{margin:0;padding:0;list-style:none;font:500 clamp(13px,1.25vw,15px)/1.8 var(--f-jbody);counter-reset:d}
.obj li{display:flex;gap:10px;align-items:baseline;counter-increment:d}
.obj li::before{content:counter(d,upper-roman) ".";flex:none;width:1.8em;font:400 15px var(--f-sc);color:var(--gold);text-align:right}
.obj li.done{color:var(--mute);text-decoration:line-through;text-decoration-color:rgba(158,43,37,.9);text-decoration-thickness:1px}
.eye{position:absolute;left:50%;top:max(14px,3vh);transform:translateX(-50%);width:92px;height:40px}
.eye svg{width:100%;height:100%;overflow:visible}
.noise{position:absolute;right:max(24px,3vw);bottom:max(22px,4.5vh);width:48px;height:48px;display:grid;place-items:center}
.noise span{position:absolute;inset:4px;border:1px solid var(--ivory);border-radius:50%;opacity:0;transform:scale(.3)}
.locknote{position:absolute;left:50%;bottom:max(8px,2.6vh);transform:translateX(-50%);white-space:nowrap;font:500 clamp(12px,1.2vw,14px) var(--f-jbody);letter-spacing:.14em;color:var(--ivory);opacity:.85;padding:3px 16px;border-top:1px solid var(--hair);border-bottom:1px solid var(--hair);background:rgba(8,7,6,.5);text-shadow:0 1px 3px #000}
.sub{position:absolute;left:50%;bottom:max(22px,9vh);transform:translateX(-50%);max-width:min(82vw,760px);text-align:center;
  font:700 calc(clamp(15px,1.65vw,19px) * var(--subscale,1))/1.75 var(--f-jbody);letter-spacing:.04em;padding:8px 34px;
  background:radial-gradient(ellipse at center,rgba(8,7,6,.62),rgba(8,7,6,0) 74%);text-shadow:0 1px 3px #000,0 0 2px #000}
.sub .who{display:block;font:700 calc(13px * var(--subscale,1)) var(--f-cap);letter-spacing:.3em;color:var(--sage);margin-bottom:1px;text-transform:uppercase}
.sub .who.kid{color:var(--rose)}
.toast{position:absolute;left:50%;top:70%;transform:translateX(-50%);text-align:center;font:500 clamp(14px,1.4vw,16px)/1.8 var(--f-jbody);letter-spacing:.05em;
  color:var(--ivory);text-shadow:0 1px 3px #000;padding:6px 34px;background:radial-gradient(ellipse at center,rgba(8,7,6,.7),rgba(8,7,6,0) 74%)}

/* ---------- full-screen states ---------- */
.card{position:absolute;inset:0;display:grid;place-items:center;background:radial-gradient(ellipse at center,rgba(6,5,4,.62),rgba(3,3,2,.9));pointer-events:auto;padding:16px;box-sizing:border-box;overflow:auto}
.card .inner{max-width:680px;width:100%;text-align:center;display:flex;flex-direction:column;gap:16px;align-items:center}
.title{background:radial-gradient(ellipse at center,rgba(5,4,4,.82) 0,rgba(5,4,4,.7) 45%,rgba(3,3,2,.92) 85%)!important}
.title .frame{max-width:660px;width:100%;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;gap:12px}
.title h1{margin:4px 0 0;text-align:center;white-space:nowrap;font:400 clamp(34px,5.4vw,64px)/1.05 var(--f-black);letter-spacing:.03em;margin-right:-.03em;color:var(--ivory);text-shadow:0 2px 24px rgba(0,0,0,.8)}
.title .deliv{font:400 clamp(22px,2.8vw,32px)/1.1 var(--f-black);letter-spacing:.14em;margin-right:-.14em;color:var(--gold)}
.title .date{font:italic 400 clamp(16px,1.7vw,19px) var(--f-roman);color:var(--mute);letter-spacing:.03em}
.title .tag{font:700 clamp(14px,1.6vw,17px) var(--f-jfest);color:var(--ink);letter-spacing:.14em;margin:2px 0}
.title .tag b{color:#e0857c;font-weight:700}
.keys{display:grid;grid-template-columns:auto auto;gap:8px 18px;font:500 13px var(--f-jbody);color:var(--mute);text-align:left;align-items:center;margin:2px 0 6px;letter-spacing:.04em}
.keys .k{display:flex;gap:4px;justify-content:flex-end}
.keys kbd{font-size:11.5px;height:21px;min-width:21px}
.title .note{font:italic 400 15px var(--f-roman);color:var(--mute)}
.pause .frame,.end .frame{display:flex;flex-direction:column;align-items:center;gap:16px;min-width:min(440px,86vw);box-sizing:border-box;background:radial-gradient(ellipse at center,rgba(14,12,10,.7),rgba(14,12,10,0) 80%)}
.big{font:400 clamp(28px,4.4vw,46px)/1.15 var(--f-jfear);color:var(--ivory);letter-spacing:.2em;margin-right:-.2em;text-shadow:0 2px 20px rgba(0,0,0,.7)}
.pause .big,.sackin .big{font-family:var(--f-jfest);font-weight:700}
.big.en{font-family:var(--f-black);font-weight:400;letter-spacing:.04em;margin-right:-.04em}
.mute{color:var(--mute);font-size:14px;line-height:1.8;letter-spacing:.04em}
label.sl{display:grid;grid-template-columns:7em 1fr;gap:14px;align-items:center;font:500 14px var(--f-jbody);color:var(--ink);width:min(320px,70vw);letter-spacing:.06em}
input[type=range]{-webkit-appearance:none;appearance:none;height:1px;background:var(--hair);outline:none}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:9px;height:9px;transform:rotate(45deg);background:var(--gold);border:0;cursor:pointer}
input[type=range]::-moz-range-thumb{width:9px;height:9px;background:var(--gold);border:0;border-radius:0}
input[type=range]:focus-visible{outline:1px solid var(--gold);outline-offset:8px}
.letter{background:#e9e0c8 radial-gradient(ellipse at 30% 20%,rgba(255,255,255,.35),transparent 60%);color:#3a2a1a;padding:32px 36px;max-width:420px;
  box-shadow:0 14px 48px #000, inset 0 0 44px rgba(120,90,50,.22);transform:rotate(-1.2deg);font:400 clamp(20px,2.4vw,26px)/1.8 var(--f-hand);text-align:left;white-space:pre-line}
.letter small{display:block;text-align:right;font-size:.7em;margin-top:10px}
/* the portrait on an ivory studio mount */
.cabinet{background:linear-gradient(#ebe3cf,#d9cfb6);padding:16px 16px 12px;box-shadow:0 18px 60px #000;transform:rotate(1.2deg);max-width:min(460px,78vw);outline:1px solid rgba(120,96,54,.6);outline-offset:-8px}
.cabinet img{display:block;width:100%;image-rendering:pixelated;box-shadow:0 0 0 1px #8a6e3e}
.cabinet .cap{font:italic 400 17px var(--f-roman);color:#3a2c1c;margin-top:10px}
.cabinet .studio{font:400 10px var(--f-cap);letter-spacing:.2em;color:#7a6440;margin-top:3px;text-transform:uppercase}
.caughtLine{font:400 clamp(30px,4.6vw,48px) var(--f-jfear);color:#e4dccb;letter-spacing:.5em;margin-right:-.5em;text-shadow:0 0 24px rgba(158,43,37,.55),0 0 1px rgba(228,220,203,.8),0 2px 4px #000}
.flash.ok{font-family:var(--f-jfest);font-weight:700;text-shadow:0 0 30px rgba(240,200,110,.6),0 2px 6px #000}
.flash{font:400 clamp(30px,5vw,54px) var(--f-jfear);color:var(--ivory);letter-spacing:.24em;margin-right:-.24em;text-shadow:0 0 30px rgba(255,230,200,.6),0 0 1px rgba(255,240,220,.85),0 2px 6px #000}
.stats{display:grid;grid-template-columns:auto auto;gap:6px 22px;font:500 18px var(--f-jbody);color:var(--ink);font-variant-numeric:lining-nums tabular-nums;margin:0}
.stats dt{color:var(--mute);font:500 13px var(--f-jbody);letter-spacing:.08em;text-align:right;align-self:center}.stats dd{margin:0;text-align:left}

/* ---------- Santa's ledger, the sack, the epilogue and the score sheet: Victorian paper, serif, sepia ---------- */
.paper{position:relative;background:#e6dbc0 radial-gradient(ellipse at 30% 15%,rgba(255,255,255,.4),transparent 60%);color:#3a2a1a;box-shadow:0 14px 48px #000,inset 0 0 52px rgba(120,90,50,.28);padding:26px 34px 22px;box-sizing:border-box;text-align:left;font-family:var(--f-hand)}
.paper::after{content:"";position:absolute;inset:7px;border:1px solid rgba(90,60,30,.35);pointer-events:none}
.paper .ph{display:flex;justify-content:space-between;align-items:baseline;gap:18px;border-bottom:2px double rgba(90,60,30,.55);padding-bottom:6px;margin-bottom:6px}
.paper .pt{font:700 clamp(20px,2.4vw,26px) var(--f-jfest);letter-spacing:.2em;color:#2a1a0e}
.paper .pc{font:500 clamp(18px,2vw,22px) var(--f-jbody);color:#7a2a20;font-variant-numeric:lining-nums}
.paper .pe{font:italic 400 14.5px var(--f-roman);color:#7a6040;letter-spacing:.06em;margin-bottom:8px}
.paper ol{list-style:none;margin:0;padding:0;background:repeating-linear-gradient(transparent 0 33px,rgba(90,60,30,.28) 33px 34px)}
.paper li{display:flex;align-items:center;gap:14px;min-height:34px;line-height:34px;font:400 clamp(16px,1.7vw,19px) var(--f-hand)}
.paper li.blank{color:rgba(90,60,30,.35)}
.paper .mk{position:static;width:auto;height:auto;margin:0;filter:none;will-change:auto;flex:none;min-width:3.6em;text-align:center;font:700 14px var(--f-jfest);letter-spacing:.1em;border:1.5px solid currentColor;border-radius:3px;padding:0 6px;line-height:22px;transform:rotate(-3deg);opacity:.92}
.paper li.blank .mk{border-style:dashed;visibility:hidden}
.paper .good .mk{color:#3d6a3a}.paper .bad .mk{color:#9e2b25}.paper .q .mk{color:#6a5a38}.paper .wish .mk{color:#2c4a7a}
.paper .pf{margin-top:12px;font:italic 400 14.5px var(--f-roman);color:#7a6040;text-align:right}
.paper .pf kbd{color:#3a2a1a;border-color:rgba(90,60,30,.5);background:rgba(255,255,255,.25)}
.paper li .tx{display:flex;flex-direction:column;justify-content:center;min-width:0;line-height:1.1}
.paper li .tx small{font:400 12.5px/15px var(--f-jbody);color:#7a6040;letter-spacing:.04em}
.paper li .tx .rd{line-height:19px}
.paper li.open .mk{border-style:dashed;color:rgba(90,60,30,.5)}.paper li.open .tx .rd{color:rgba(90,60,30,.55);font-style:italic}
.paper li.edit{cursor:pointer}.paper li.edit:hover{background:rgba(255,255,255,.32)}
.paper li.edit::after{content:"✎";margin-left:auto;color:rgba(90,60,30,.4);font-size:14px}
.notepaper{width:min(520px,92vw)}
.notepaper .fact{font:500 clamp(17px,1.9vw,21px)/1.6 var(--f-hand);color:#2a1a0e;margin:6px 0 10px;border-bottom:1px solid rgba(90,60,30,.3);padding-bottom:6px}
.notepaper .ask{font:italic 400 13px var(--f-roman);color:#7a6040;margin-bottom:8px;letter-spacing:.06em}
.notepaper .reads{display:flex;flex-direction:column;gap:8px}
.paper button.rd2{display:flex;flex-direction:row;align-items:center;gap:12px;justify-content:flex-start;text-align:left;min-width:0;width:100%;padding:8px 12px;background:rgba(255,255,255,.2);border:2px solid rgba(90,60,30,.4);border-radius:4px;color:#3a2a1a;font:500 clamp(16px,1.8vw,19px) var(--f-hand);letter-spacing:.04em}
.paper button.rd2::before,.paper button.rd2::after{display:none}
.paper button.rd2 kbd{color:#3a2a1a;border-color:rgba(90,60,30,.5);background:rgba(255,255,255,.25);height:20px;min-width:20px;font-size:11px;flex:none}
.paper button.rd2 .mk{opacity:1}
.paper button.rd2:hover,.paper button.rd2:focus-visible{background:rgba(255,255,255,.45);border-color:#3a2a1a}
.paper button.rd2.cur{border-color:#3a2a1a;background:rgba(255,255,255,.4)}
.paper button.later{display:block;margin:10px 0 0 auto;background:none;border:none;color:#7a6040;font:italic 500 14px var(--f-jbody);letter-spacing:.1em;text-decoration:underline;min-width:0;padding:4px 8px}
.paper button.later::before,.paper button.later::after{display:none}
.paper button.later:hover{color:#3a2a1a}
.paper button.later kbd{color:#3a2a1a;border-color:rgba(90,60,30,.5);background:rgba(255,255,255,.25);height:18px;min-width:18px;font-size:10px;margin-right:6px}
.scorepaper .mentor{margin:8px 0 0;font:italic 500 clamp(15px,1.7vw,18px)/1.7 var(--f-hand);color:#7a2a20;text-align:center}
.ledger{width:min(520px,92vw)}
.verdict{margin-top:12px;border-top:2px double rgba(90,60,30,.55);padding-top:8px;display:grid;grid-template-columns:auto 1fr;gap:6px 16px;align-items:center}
.verdict .vt{font:700 18px var(--f-jfest);letter-spacing:.3em;color:#2a1a0e}.verdict .vt small{display:block;font:italic 400 13px var(--f-roman);letter-spacing:.1em;color:#7a6040}
.verdict .stamps{display:flex;gap:12px;justify-content:flex-end}
.verdict .vn{grid-column:1/3;font:italic 500 13px var(--f-jbody);color:#7a6040;min-height:1.4em}
.paper button.stamp{position:relative;display:inline-flex;align-items:center;gap:8px;min-width:0;padding:8px 16px 8px 10px;background:rgba(255,255,255,.18);border:3px double rgba(90,60,30,.5);border-radius:4px;color:rgba(90,60,30,.6);font:700 20px var(--f-jfest);letter-spacing:.14em;transform:rotate(-2deg);transition:opacity .25s,color .25s,background .25s}
.paper button.stamp::before,.paper button.stamp::after{display:none}
.paper button.stamp.bad{transform:rotate(2deg)}
.paper button.stamp kbd{color:#3a2a1a;border-color:rgba(90,60,30,.5);background:rgba(255,255,255,.25);height:20px;min-width:20px;font-size:11px}
.paper button.stamp:hover:not(:disabled){background:rgba(255,255,255,.4);color:#3a2a1a}
.paper button.stamp.faded{opacity:.42}
.paper button.stamp.good.inked{color:#3d6a3a;border-color:#3d6a3a;background:rgba(61,106,58,.12);text-shadow:0 0 1px rgba(61,106,58,.7),1px 1px 0 rgba(61,106,58,.3)}
.paper button.stamp.bad.inked{color:#9e2b25;border-color:#9e2b25;background:rgba(158,43,37,.1);text-shadow:0 0 1px rgba(158,43,37,.7),1px 1px 0 rgba(158,43,37,.3)}
.paper button.stamp.hit{animation:stampdown .42s cubic-bezier(.2,.9,.3,1.2)}
@keyframes stampdown{0%{transform:translateY(-26px) scale(1.7) rotate(-14deg);opacity:0;box-shadow:0 0 0 rgba(0,0,0,0)}55%{transform:translateY(2px) scale(.94) rotate(-4deg);opacity:1;box-shadow:0 0 18px currentColor}100%{transform:rotate(-2deg) scale(1);box-shadow:0 0 0 rgba(0,0,0,0)}}
.paper button.stamp:disabled{cursor:default}
#sackVerdict b{font:700 20px var(--f-jfest);letter-spacing:.2em;padding:0 8px}#sackVerdict b.good{color:#8fc08a}#sackVerdict b.bad{color:#d0645a}
.sackin{max-width:880px;gap:12px}
.sackin .big{font-size:clamp(22px,3.2vw,34px)}
.gifts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;width:100%}
.gifts button.gift{display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto;column-gap:12px;row-gap:3px;text-align:left;align-items:center;justify-content:stretch;padding:12px 18px;min-width:0;background:rgba(14,12,10,.55)}
.gifts button.gift kbd{grid-row:1/3;align-self:center}
.gifts button.gift .jp{font:700 17px var(--f-jfest);letter-spacing:.12em;margin:0}
.gifts button.gift .ds{font:500 13px/1.6 var(--f-jbody);color:var(--mute);letter-spacing:.03em;text-align:left}
.gifts button.gift:hover .ds,.gifts button.gift:focus-visible .ds{color:var(--ivory)}
.sackmini{width:min(520px,92vw);padding:12px 24px 8px}.sackmini li{min-height:28px;line-height:28px;font-size:15px}.sackmini ol{background:repeating-linear-gradient(transparent 0 27px,rgba(90,60,30,.28) 27px 28px)}
.sackmini .ph{margin-bottom:2px}.sackmini .pt{font-size:16px}
#epilogue{pointer-events:none}
#epilogue .bar{position:absolute;left:0;right:0;height:11vh;background:#000}
#epilogue .bar.t{top:0}#epilogue .bar.b{bottom:0}
#epilogue .when{position:absolute;left:50%;top:13vh;transform:translateX(-50%);font:italic 400 clamp(15px,1.7vw,19px) var(--f-roman);letter-spacing:.14em;color:var(--ivory);text-shadow:0 1px 6px #000;opacity:.85;white-space:nowrap}
#epilogue .cap{position:absolute;left:50%;bottom:24vh;transform:translateX(-50%);width:min(86vw,780px);text-align:center;font:500 clamp(16px,2vw,23px)/1.8 var(--f-jbody);letter-spacing:.08em;color:var(--ivory);text-shadow:0 1px 4px #000,0 0 14px rgba(0,0,0,.8);transition:opacity .8s;opacity:0}
#epilogue .cap.on{opacity:1}
#epilogue .go{position:absolute;right:max(24px,4vw);bottom:max(16px,2vh);pointer-events:auto}
.scorepaper{width:min(560px,92vw)}
.scorepaper .row2{display:grid;grid-template-columns:1fr auto;gap:6px 18px;margin:6px 0 0;font:400 clamp(15px,1.6vw,18px) var(--f-hand);line-height:34px;background:repeating-linear-gradient(transparent 0 33px,rgba(90,60,30,.28) 33px 34px)}
.scorepaper .row2 span:nth-child(odd){color:#5a4028}.scorepaper .row2 span:nth-child(even){text-align:right;font-variant-numeric:lining-nums tabular-nums}
.scorepaper .judge{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:10px 0 2px;padding:6px 0}
.scorepaper .marks{display:flex;gap:14px;flex:none}.scorepaper .mk2{display:flex;flex-direction:column;align-items:center;gap:4px;font:700 12px var(--f-jfest);letter-spacing:.2em;color:#5a4028}
.scorepaper .mk2 .mark{width:72px;height:72px;font-size:46px}
.scorepaper .mark{font:700 64px/1 var(--f-jfest);color:#9e2b25;transform:rotate(-6deg);border:3px double #9e2b25;border-radius:50%;width:92px;height:92px;display:grid;place-items:center;flex:none;text-shadow:none}
.scorepaper .jt{font:400 clamp(15px,1.6vw,18px)/1.7 var(--f-hand);color:#3a2a1a}
.scorepaper .jt b{display:block;font:700 clamp(17px,2vw,22px) var(--f-jfest);letter-spacing:.1em}
.tease{font:400 clamp(18px,2.2vw,24px) var(--f-jfear);letter-spacing:.3em;color:var(--ivory);margin-top:4px;text-shadow:0 0 20px rgba(255,230,200,.35)}
/* epilogue: only the radio line stays of the HUD */
.layer.epi .dot,.layer.epi .obj,.layer.epi .noise,.layer.epi .eye,.layer.epi .ring,.layer.epi .toast{display:none!important}
.layer.epi .sub{bottom:max(22px,13vh)}
@media (max-height:700px){.sackmini{display:none}}
@media (max-width:640px){.gifts{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){.noise span{transition:none}button{transition:none}.paper button.stamp.hit{animation:none}}
@media (max-height:620px){.title .keys{display:none}}
@media (max-height:780px){.title .frame{padding-top:22px;padding-bottom:22px;gap:8px}}
`;

// ---------- engraved ornaments (fine strokes, like a copperplate headpiece) ----------
const DIVIDER = `<svg viewBox="0 0 240 14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width=".8" stroke-linecap="round">
  <defs><linearGradient id="hl" x1="0" x2="1"><stop offset="0" stop-color="currentColor" stop-opacity="0"/><stop offset="1" stop-color="currentColor"/></linearGradient>
  <linearGradient id="hr" x1="1" x2="0"><stop offset="0" stop-color="currentColor" stop-opacity="0"/><stop offset="1" stop-color="currentColor"/></linearGradient></defs>
  <path d="M0 7H100" stroke="url(#hl)"/><path d="M140 7H240" stroke="url(#hr)"/>
  <path d="M100 7c5 0 7-4 4-5.5s-5 2-2 3.5"/><path d="M140 7c-5 0-7-4-4-5.5s5 2 2 3.5"/>
  <path d="M100 7c5 0 7 4 4 5.5s-5-2-2-3.5"/><path d="M140 7c-5 0-7 4-4 5.5s5-2 2-3.5"/>
  <path d="M120 2.5l4.5 4.5-4.5 4.5-4.5-4.5z" fill="currentColor" stroke="none"/></svg>`;
const CORNER = `<svg viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width=".9" stroke-linecap="round">
  <path d="M1 21V1h20"/><path d="M5 12c0-4 3-7 7-7"/><path d="M8 12c0-2 2-4 4-4"/><circle cx="1" cy="1" r="1.3" fill="currentColor" stroke="none"/></svg>`;
export const orn = { divider: `<span class="divider">${DIVIDER}</span>`, corners: ['tl', 'tr', 'bl', 'br'].map(c => `<span class="corner c-${c}">${CORNER}</span>`).join('') };
export const btn = (jp, en, cls = '', id = '') => `<button type="button" ${id ? `id="${id}"` : ''} class="${cls}"><span class="jp">${jp}</span><span class="en">${en}</span></button>`;

export function createHUD() {
  const fontsReady = loadFonts();
  const st = document.createElement('style'); st.textContent = CSS + MENU_CSS; document.head.appendChild(st);
  const root = document.getElementById('app') || document.body;
  root.insertAdjacentHTML('beforeend', `
  <div id="stage"><canvas id="game"></canvas></div>
  <div class="layer" id="hud" hidden>
    <div class="obj" id="obj"></div>
    <div class="eye" id="eye" hidden><svg viewBox="0 0 96 44" aria-hidden="true">
      <path d="M2 22H14M82 22H94" stroke="#b89a5e" stroke-width=".8"/>
      <path d="M16 22Q48 -2 80 22Q48 46 16 22Z" fill="rgba(11,10,9,.7)" stroke="#e6dcc4" stroke-width="1.2"/>
      <clipPath id="ec"><path d="M16 22Q48 -2 80 22Q48 46 16 22Z"/></clipPath>
      <rect id="eyefill" x="16" y="0" width="0" height="44" fill="#9e2b25" clip-path="url(#ec)"/>
      <circle cx="48" cy="22" r="6.5" fill="none" stroke="#e6dcc4" stroke-width="1.2"/><circle cx="48" cy="22" r="2.6" fill="#e6dcc4"/></svg></div>
    <div class="dot"></div>
    <div class="ring" id="ring" hidden style="--p:0"></div>
    <div class="prompt" id="prompt" hidden></div>
    <div class="tutkey" id="tutKey" hidden></div>
    <div class="noise" id="noise" aria-hidden="true"><span></span><span></span></div>
    <div class="toast" id="toast" hidden></div>
    <div class="locknote" id="lockNote" hidden></div>
    <div class="sub" id="sub" hidden></div>
    <div id="hideFrame" hidden style="position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,#000 0,#000 34%,transparent 44%,transparent 56%,#000 66%,#000 100%)"></div>
  </div>
  ${FILTER_SVG}
  <div class="layer click mn" id="title">${titleHTML()}</div>
  <div class="layer click mn" id="pause" hidden>${pauseHTML()}</div>
  <div class="layer click" id="letter" hidden><div class="card"><div class="inner"><div class="letter" id="letterText"></div>${btn('閉じる', 'Close', '', 'btnLetter')}</div></div></div>
  <div class="layer click" id="ledger" hidden><div class="card"><div class="inner">
    <div class="paper ledger"><div class="ph"><span class="pt">サンタの帳簿</span><span class="pc" id="ledgerCount">0 / 8</span></div>
      <div class="pe">Santa's Ledger &nbsp;·&nbsp; 28, Whitechapel</div><ol id="ledgerLines"></ol>
      <div class="verdict"><div class="vt">判定<small>Verdict</small></div><div class="stamps" id="stamps"><button type="button" class="stamp good" data-v="good" aria-pressed="false"><kbd>1</kbd><span>いい子</span></button><button type="button" class="stamp bad" data-v="bad" aria-pressed="false"><kbd>2</kbd><span>悪い子</span></button></div><div class="vn" id="vNote"></div></div>
      <div class="pf"><kbd>Tab</kbd> とじる</div></div>
    ${btn('閉じる', 'Close', '', 'btnLedger')}
  </div></div></div>
  <div class="layer click" id="note" hidden><div class="card"><div class="inner">
    <div class="paper notepaper"><div class="ph"><span class="pt">帳簿に書き込む</span><span class="pc" id="noteNo"></span></div>
      <div class="pe">Santa's Ledger &nbsp;·&nbsp; Reading the clue</div>
      <div class="fact" id="noteFact"></div><div class="ask">これを、どう読む？</div>
      <div class="reads" id="noteReads"></div>
      <button type="button" class="later" id="btnNoteLater"><kbd>3</kbd>あとで</button></div>
  </div></div></div>
  <div class="layer click" id="sack" hidden><div class="card"><div class="inner sackin">
    <div class="eyebrow">The Sack</div><div class="big">靴下に、何を入れる？</div>${orn.divider}
    <div class="mute" id="sackVerdict" style="font-size:15px"></div><div class="mute">袋の中から、ひとつだけ。帳簿を見て、決めろ。</div>
    <div class="gifts" id="gifts"></div>
    <div class="paper sackmini"><div class="ph"><span class="pt">帳簿</span><span class="pc" id="sackCount">0 / 8</span></div><ol id="sackLines"></ol></div>
  </div></div></div>
  <div class="layer" id="epilogue" hidden><div class="bar t"></div><div class="bar b"></div><div class="when">Christmas Morning &nbsp;·&nbsp; the xxv<sup style="font-size:.6em">th</sup> of December, MDCCCLXXXVIII</div><div class="cap" id="epCap"></div><div class="go" id="epGo" hidden>${btn('次へ', 'Continue', 'primary', 'btnEpilogue')}</div></div>
  <div class="layer click" id="caught" hidden>
    <div class="card"><div class="inner">
      <div class="cabinet"><img id="photoImg" alt="見つかった瞬間の記念写真"><div class="cap" id="photoCap"></div><div class="studio">W. Rose &amp; Sons &nbsp;·&nbsp; Photographic Artists &nbsp;·&nbsp; Whitechapel Road</div></div>
      <div class="caughtLine" id="caughtLine">みつけた</div>
      <div class="row">${btn('もう一度', 'Again', 'primary', 'btnRetry')}${btn('写真を保存', 'Keep the Portrait', '', 'btnSave')}</div>
      <div class="mute" id="retryNote"></div>
    </div></div>
  </div>
  <div class="layer click" id="ending" hidden>
    <div class="card end"><div class="inner" id="endInner"></div></div>
  </div>
  <div class="layer" id="flashText" hidden><div class="card" style="background:transparent;pointer-events:none"><div class="flash" id="flashLine">サンタさんだ！</div></div></div>
  `);
  const $ = (id) => document.getElementById(id);
  let subTimer = null, toastTimer = null, _pt = null, _rk = null, _ew = null, _nk = null;
  const hud = {
    $, canvas: $('game'), orn, btn, fontsReady,
    show(id, on = true) { $(id).hidden = !on; },
    objectives(list) { hud.lastObjectives = list; $('obj').innerHTML = '<h2>Deliveries</h2><ol>' + list.map(o => `<li class="${o.done ? 'done' : ''}">${o.text}</li>`).join('') + '</ol>'; },
    // called every frame by the game loop: only touch the DOM when the value changed
    prompt(text) { const p = $('prompt'); if (!text) { if (!p.hidden) p.hidden = true; _pt = null; return; } if (text !== _pt) { _pt = text; p.innerHTML = text; } if (p.hidden) p.hidden = false; },
    ring(v) { const r = $('ring'), h = v <= 0, k = h ? '' : v.toFixed(3); if (r.hidden !== h) r.hidden = h; if (k !== _rk) { _rk = k; if (!h) r.style.setProperty('--p', k); } },
    eye(v, awake) { const e = $('eye'), h = !(v > 0.01 || awake), w = (64 * Math.min(1, v)).toFixed(1); if (e.hidden !== h) e.hidden = h; if (w !== _ew) { _ew = w; $('eyefill').setAttribute('width', w); } },
    noise(level) {
      const a = Math.min(1, level * 2).toFixed(2), b = `scale(${(0.3 + level * 0.8).toFixed(2)})`, c = Math.min(1, Math.max(0, level - 0.4) * 2).toFixed(2), d = `scale(${(0.5 + level * 0.6).toFixed(2)})`;
      const k = a + b + c + d; if (k === _nk) return; _nk = k;
      const spans = $('noise').children;
      spans[0].style.opacity = a; spans[0].style.transform = b; spans[1].style.opacity = c; spans[1].style.transform = d;
    },
    say(who, text, ms = 3800, kid = false) {
      const s = $('sub'); s.hidden = false; s.innerHTML = `<span class="who ${kid ? 'kid' : ''}">${who}</span>${text}`;
      clearTimeout(subTimer); subTimer = setTimeout(() => { s.hidden = true; }, ms);
    },
    lockNote(html) { const k = $('lockNote'); if (!html) { k.hidden = true; return; } k.innerHTML = html; k.hidden = false; },
    tutKey(html) { const k = $('tutKey'); if (!html) { k.hidden = true; return; } k.innerHTML = html; k.hidden = false; },
    toast(text, ms = 2600) { const t = $('toast'); t.hidden = false; t.innerHTML = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms); },
  };
  return hud;
}
