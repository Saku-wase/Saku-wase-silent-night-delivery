// Title and pause menus ("A: Living street"): a left column of words over the live 3D scene, lamplight ink-bleed underline and an amber diamond on the selected item.
// Markup + CSS live here, hud.js embeds them. One small navigation engine serves both screens (mouse hover / click, arrows or W S, A D to adjust, Enter / Space, Esc).
import { getQuality, setQuality } from './quality.js';

// ---------- content ----------
const ITEMS = [['start', '配達をはじめる', 'Commence'], ['tut', 'チュートリアルをもう一度', 'Tutorial'], ['open:settings', '設定', 'Settings'], ['open:controls', '操作方法', 'Controls']];
const TABS = [['resume', '再開', 'Resume'], ['settings', '設定', 'Settings'], ['controls', '操作方法', 'Controls'], ['restart', '最初から', 'Restart']];
const KEYS = [[['W', 'A', 'S', 'D'], '歩く（マウスで見回す）', 'Walk, look with the mouse'], [['C'], 'しゃがむ ― 足音が消え、物陰に隠れられる', 'Crouch: silent steps, hide in shadow'], [['Shift'], '走る ― ローブの鈴が鳴る', 'Run: the bells on your robe ring'],
  [['E'], '調べる・隠れる／長押しでプレゼントを置く', 'Examine, hide / hold to place'], [['Tab'], '帳簿', 'Ledger'], [['Esc'], '一時停止', 'Pause']];
const DEFS = {
  sens: { kind: 'range', jp: 'マウス感度', en: 'Mouse sensitivity', min: 1, max: 10, step: 1 },
  vol: { kind: 'range', jp: '音量', en: 'Volume', min: 0, max: 100, step: 5 },
  quality: { kind: 'seg', jp: '画質', en: 'Quality', opts: [['low', '低', 'Low'], ['medium', '中', 'Medium'], ['high', '高', 'High']] },
  invert: { kind: 'seg', jp: '上下反転', en: 'Invert Y', opts: [['off', 'オフ', 'Off'], ['on', 'オン', 'On']] },
  subs: { kind: 'seg', jp: '字幕の大きさ', en: 'Subtitle size', opts: [['s', '小', 'S'], ['m', '中', 'M'], ['l', '大', 'L']] },
};
const ORDER = ['sens', 'vol', 'quality', 'invert', 'subs'];
// mouse sensitivity step 1..10 <-> radians per pixel (the game's own range 0.0008 .. 0.005; default 0.0022 is step 4)
export const sensOf = (n) => 0.0008 + (n - 1) / 9 * 0.0042;
export const stepOfSens = (s) => Math.max(1, Math.min(10, Math.round((s - 0.0008) / 0.0042 * 9 + 1)));
const KEY = 'snd_settings';
const DEFAULTS = { sens: 4, vol: 80, invert: 'off', subs: 'm' };
const DATE = 'the xxiv<sup>th</sup> of December, MDCCCLXXXVIII';
const TAG = (b) => `新人サンタの初仕事。子どもに<b>${b}</b>。`;
const PHONES = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15v-3a8 8 0 0 1 16 0v3" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="3" y="14" width="4" height="7" rx="1.2" fill="currentColor"/><rect x="17" y="14" width="4" height="7" rx="1.2" fill="currentColor"/></svg>';

const setRow = (k) => {
  const d = DEFS[k]; let ctl;
  if (d.kind === 'range') ctl = '<span class="rng"><span class="bar" data-bar><span class="fill"></span><span class="knob"></span></span><output></output></span>';
  else ctl = `<span class="seg" role="radiogroup" aria-label="${d.en}">${d.opts.map(o => `<span role="radio" class="sg" data-v="${o[0]}"><b>${o[1]}</b><small>${o[2]}</small></span>`).join('')}</span>`;
  return `<div class="set" data-item tabindex="0" data-key="${k}" data-kind="${d.kind}" role="group" aria-label="${d.jp} ${d.en}"><span class="lab"><span class="jp">${d.jp}</span><span class="en">${d.en}</span></span><span class="ctl">${ctl}</span></div>`;
};
const keysHTML = () => `<dl class="mkeys">${KEYS.map(k => `<dt>${k[0].map(x => `<kbd>${x}</kbd>`).join('')}</dt><dd><span class="jp">${k[1]}</span><span class="en">${k[2]}</span></dd>`).join('')}</dl>`;
const aItem = (it, i, extra = '') => `<div class="a-item${i === 0 && !extra ? ' primary' : ''}" data-item tabindex="0" ${extra.includes('role=') ? '' : 'role="menuitem"'} data-act="${it[0]}"${extra}><span class="mk"></span><span class="jp">${it[1]}</span><span class="en">${it[2]}</span><span class="ink"></span></div>`;

export const titleHTML = () => `
<div class="shade"></div><div class="grain"></div>
<section class="scr on" data-panel="main" aria-label="Title">
  <div class="col">
    <div class="swap is-on" data-pnl="main">
      <div class="meyebrow">Whitechapel · Londinium</div>
      <h1>Silent Night</h1><div class="deliv">Delivery</div>
      <div class="mdate">${DATE}</div>
      <div class="mtag" id="mnTag">${TAG('見られてはいけない')}</div>
      <div class="menu" role="menu">${ITEMS.map((it, i) => aItem(it, i)).join('')}</div>
    </div>
    <div class="swap" data-pnl="settings">
      <div class="subh"><span class="jp">設定</span><span class="en">Settings</span></div>
      ${ORDER.map(setRow).join('')}
      <div class="back">${aItem(['back', '戻る', 'Back'], 9, ' data-x')}</div>
    </div>
    <div class="swap" data-pnl="controls">
      <div class="subh"><span class="jp">操作方法</span><span class="en">Controls</span></div>
      ${keysHTML()}
      <div class="back">${aItem(['back', '戻る', 'Back'], 9, ' data-x')}</div>
    </div>
  </div>
  <div class="foot"><div class="mnote">${PHONES}音が出ます。ヘッドホン推奨。<span class="en">Sound on, headphones advised</span></div>
    <div class="hints"><span><kbd>↑↓</kbd>選ぶ</span><span><kbd>Enter</kbd>決定</span><span><kbd>Esc</kbd>戻る</span></div></div>
</section>`;

export const pauseHTML = () => `
<canvas class="psnow" aria-hidden="true"></canvas><div class="shade"></div><div class="vig"></div><div class="grain"></div>
<section class="scr on" data-panel="tabs" data-tab="resume" aria-label="Pause">
  <div class="left">
    <div class="ph"><span class="jp">一時停止</span><span class="en">Intermission</span></div>
    <nav class="tabs" data-pnl="tabs" role="tablist">${TABS.map(t => aItem([t[0], t[1], t[2]], 9, ` data-tab="${t[0]}" role="tab"`)).join('')}${aItem(['tut', 'チュートリアルをもう一度', 'Tutorial'], 9, ' data-sub')}</nav>
    <div class="pobj" id="pobj"></div>
  </div>
  <div class="panes">
    <div class="pane" data-pane="resume"><div class="subh"><span class="jp">再開</span><span class="en">Resume</span></div><p>配達に戻ります。子どもたちはまだ起きているかもしれません。<span class="en">Return to the round. The children may still be awake.</span></p><p><kbd>Esc</kbd> でも再開できます。<span class="en">Esc also resumes.</span></p></div>
    <div class="pane" data-pane="settings" data-pnl="p-settings"><div class="subh"><span class="jp">設定</span><span class="en">Settings</span></div>${ORDER.map(setRow).join('')}</div>
    <div class="pane" data-pane="controls"><div class="subh"><span class="jp">操作方法</span><span class="en">Controls</span></div>${keysHTML()}</div>
    <div class="pane" data-pane="restart" data-pnl="p-restart"><div class="confirm"><p class="q">最初からやり直しますか？</p><p id="restartNote">今夜の配達記録は消えてしまいます。<span class="en">Start the night over? Tonight's record will be lost.</span></p>
      <div class="cbtns"><div class="cb no" data-item tabindex="0" data-act="restart-no">いいえ<small>Keep going</small></div><div class="cb yes" data-item tabindex="0" data-act="restart-yes">はい、最初から<small>Restart</small></div></div></div></div>
  </div>
</section>`;

export const FILTER_SVG = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="bleed" x="-10%" y="-60%" width="120%" height="220%">
<feTurbulence type="fractalNoise" baseFrequency=".035 .5" numOctaves="2" seed="3" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="7" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation=".5"/></filter></svg>`;

export const MENU_CSS = `
.mn{--snow:#f4efe4;--amber:#f0b25e;--rose:#e07b70;--red-2:#c23a2f;--fell:var(--f-cap);
  --noise:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .9 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  user-select:none;-webkit-user-select:none}
.mn *{box-sizing:border-box}
.mn kbd{font-family:var(--f-cap)}
.mn .swap{display:none}.mn .swap.is-on{display:block}.mn .pane{display:none}.mn .pane.is-on{display:block}
.mn .scr{position:absolute;inset:0}
.mn .shade{position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(90deg,rgba(6,5,4,.93) 0%,rgba(6,5,4,.8) 26%,rgba(6,5,4,.35) 50%,rgba(6,5,4,0) 70%),linear-gradient(0deg,rgba(6,5,4,.75) 0%,rgba(6,5,4,0) 26%),radial-gradient(ellipse 80% 90% at 70% 45%,transparent 50%,rgba(0,0,0,.5) 100%)}
.mn .grain{position:absolute;inset:-50%;pointer-events:none;background:var(--noise);opacity:.07;mix-blend-mode:overlay;animation:mnGrain 1.2s steps(6) infinite}
@keyframes mnGrain{0%{transform:translate(0,0)}20%{transform:translate(-3%,2%)}40%{transform:translate(2%,-3%)}60%{transform:translate(-2%,-1%)}80%{transform:translate(3%,3%)}100%{transform:translate(0,0)}}
.mn .col{position:absolute;left:clamp(20px,7vw,112px);top:0;bottom:0;width:min(560px,calc(100% - 40px));display:flex;flex-direction:column;justify-content:center;padding:24px 0 72px}
.mn .meyebrow{font:400 12px var(--fell);letter-spacing:.42em;text-transform:uppercase;color:var(--gold);display:flex;align-items:center;gap:14px}
.mn .meyebrow::after{content:"";width:90px;height:1px;background:linear-gradient(90deg,var(--gold),transparent)}
.mn h1{margin:14px 0 0;font:400 clamp(54px,7.4vw,98px)/.88 var(--f-black);color:var(--snow);letter-spacing:.01em;text-shadow:0 0 34px rgba(255,186,110,.22),0 3px 3px rgba(0,0,0,.9)}
.mn .deliv{font:400 clamp(30px,3.6vw,46px)/1 var(--f-black);color:var(--amber);padding-left:1.7em;margin-top:2px;text-shadow:0 0 22px rgba(240,160,70,.35),0 2px 2px #000}
.mn .mdate{margin-top:14px;font:italic 400 clamp(15px,1.35vw,18px) var(--fell);color:#b9ad95;letter-spacing:.03em}
.mn .mdate sup{font-size:.62em}
.mn .mtag{margin-top:10px;font:700 clamp(14px,1.3vw,16.5px)/1.7 var(--f-jfest);letter-spacing:.14em;color:var(--ink)}
.mn .mtag b{color:var(--rose);font-weight:700}
.mn .mtag.glitch b{color:#ff9a8c;text-shadow:0 0 10px rgba(255,120,100,.7)}
.mn .menu{margin-top:clamp(18px,4.2vh,40px);display:flex;flex-direction:column;gap:2px}
.mn .a-item{position:relative;display:flex;align-self:flex-start;align-items:baseline;gap:16px;padding:8px 0 10px 0;outline:none;cursor:pointer;transition:transform .28s cubic-bezier(.2,.7,.2,1)}
.mn .a-item .jp{position:relative;z-index:1;font:700 clamp(18px,1.75vw,23px) var(--f-jfest);letter-spacing:.12em;color:rgba(236,228,210,.6);transition:color .25s,text-shadow .25s}
.mn .a-item .en{position:relative;z-index:1;font:400 11.5px var(--fell);letter-spacing:.3em;text-transform:uppercase;color:rgba(157,147,127,.75);transition:color .25s}
.mn .a-item .ink{position:absolute;left:-14px;right:-18px;bottom:2px;height:22px;transform-origin:0 50%;transform:scaleX(0);opacity:0;pointer-events:none;transition:transform .36s cubic-bezier(.2,.75,.15,1),opacity .2s;filter:url(#bleed);
  background:radial-gradient(ellipse 60% 55% at 22% 70%,rgba(255,190,100,.55),rgba(220,130,50,.22) 45%,transparent 72%),linear-gradient(90deg,transparent 0,rgba(240,170,80,.9) 4%,rgba(240,170,80,.75) 55%,transparent 100%) 0 100%/100% 2px no-repeat}
.mn .a-item .mk{position:absolute;left:-24px;top:50%;width:7px;height:7px;margin-top:-3px;transform:rotate(45deg) scale(.4);opacity:0;background:var(--amber);box-shadow:0 0 10px 3px rgba(240,170,80,.6);transition:opacity .2s,transform .25s}
.mn .a-item.sel{transform:translateX(12px)}
.mn .a-item.sel .jp{color:#fff4de;text-shadow:0 0 18px rgba(255,180,90,.45)}
.mn .a-item.sel .en{color:var(--gold)}
.mn .a-item.sel .ink{transform:scaleX(1);opacity:1}
.mn .a-item.sel .ink.gutter{animation:mnGutter .9s steps(1,end) 1}
@keyframes mnGutter{0%{opacity:1}10%{opacity:.25;transform:scaleX(.82)}22%{opacity:.9}34%{opacity:.12;transform:scaleX(.6)}48%{opacity:.7;transform:scaleX(.9)}60%{opacity:.08;transform:scaleX(.5)}80%{opacity:.55;transform:scaleX(.95)}100%{opacity:1;transform:scaleX(1)}}
.mn .a-item.sel .mk{opacity:1;transform:rotate(45deg) scale(1)}
.mn .a-item:focus-visible .mk{animation:mnLamp 1.6s ease-in-out infinite}
.mn .a-item:focus-visible::after{content:"";position:absolute;left:-34px;right:-28px;top:0;bottom:-2px;border-left:1px solid rgba(240,178,94,.55);pointer-events:none}
@keyframes mnLamp{50%{box-shadow:0 0 16px 6px rgba(240,170,80,.75)}}
.mn .a-item.primary .jp{font-size:clamp(21px,2.05vw,27px)}
.mn .foot{position:absolute;left:clamp(20px,7vw,112px);right:clamp(20px,4vw,60px);bottom:clamp(14px,3.2vh,28px);display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;font:500 13px var(--f-jbody);color:var(--mute);letter-spacing:.08em}
.mn .mnote{display:flex;align-items:center;gap:10px}
.mn .mnote svg{width:18px;height:18px;color:var(--gold)}
.mn .mnote .en,.mn .hints .en{font:italic 400 12.5px var(--fell);letter-spacing:.04em;margin-left:6px;opacity:.8}
.mn .hints{display:flex;gap:16px;font:400 12px var(--fell);letter-spacing:.1em}
.mn .hints kbd{color:var(--ivory);border-bottom:1px solid var(--hair);padding:0 2px;margin-right:6px}
.mn .subh{display:flex;align-items:baseline;gap:14px;margin:0 0 18px}
.mn .subh .jp{font:700 30px var(--f-jfest);letter-spacing:.18em;color:var(--snow)}
.mn .subh .en{font:400 13px var(--fell);letter-spacing:.34em;text-transform:uppercase;color:var(--gold)}
.mn .set{position:relative;display:grid;grid-template-columns:9.5em 1fr;align-items:center;gap:6px 18px;outline:none;padding:10px 0 12px;color:var(--ink)}
.mn .set .lab{display:flex;flex-direction:column;gap:1px}
.mn .set .ctl{display:flex;align-items:center;gap:10px;min-width:0}
.mn .set .lab .jp{font:500 16px var(--f-jbody);letter-spacing:.1em;color:rgba(236,228,210,.82)}
.mn .set .lab .en{font:400 10.5px var(--fell);letter-spacing:.26em;text-transform:uppercase;color:var(--mute)}
.mn .set::after{content:"";position:absolute;left:-14px;right:0;bottom:0;height:16px;transform-origin:0 50%;transform:scaleX(0);transition:transform .34s cubic-bezier(.2,.75,.15,1);filter:url(#bleed);
  background:radial-gradient(ellipse 50% 60% at 15% 80%,rgba(255,190,100,.32),transparent 70%),linear-gradient(90deg,rgba(240,170,80,.85),transparent) 0 100%/100% 1.5px no-repeat}
.mn .set.sel::after{transform:scaleX(1)}
.mn .set.sel .lab .jp{color:#fff4de}
.mn .set:focus-visible{box-shadow:-14px 0 0 -13px var(--amber)}
.mn .seg{display:flex;gap:4px;flex-wrap:wrap}
.mn .sg{display:inline-flex;align-items:baseline;gap:5px;padding:3px 9px;cursor:pointer;color:rgba(236,228,210,.5);font:500 14px var(--f-jbody);border-bottom:1px solid transparent;transition:color .2s,border-color .2s}
.mn .sg small{font-size:10px;letter-spacing:.14em;text-transform:uppercase;font-family:var(--fell);color:var(--mute)}
.mn .sg[aria-checked=true]{color:var(--snow);border-bottom-color:var(--amber);text-shadow:0 0 12px rgba(255,180,90,.4)}
.mn .rng{display:flex;align-items:center;gap:12px;flex:1;min-width:0}
.mn .bar{position:relative;flex:1;min-width:90px;height:18px;cursor:pointer;touch-action:none;color:var(--ivory)}
.mn .bar::before{content:"";position:absolute;left:0;right:0;top:50%;height:1px;background:currentColor;opacity:.35}
.mn .bar .fill{position:absolute;left:0;top:50%;height:2px;margin-top:-1px;width:var(--v);background:linear-gradient(90deg,rgba(240,170,80,.3),var(--amber));box-shadow:0 0 8px rgba(240,170,80,.5)}
.mn .bar .knob{position:absolute;top:50%;left:var(--v);width:10px;height:10px;margin:-5px 0 0 -5px;transform:rotate(45deg);background:var(--amber);box-shadow:0 0 8px rgba(240,170,80,.8)}
.mn .rng output{min-width:2.4em;text-align:right;font:500 15px var(--f-jbody);color:var(--ivory);font-variant-numeric:tabular-nums lining-nums}
.mn .back{margin-top:18px}
.mn .mkeys{margin:0;display:grid;grid-template-columns:auto 1fr;gap:9px 18px;align-items:center;font:500 15px var(--f-jbody);color:var(--ink);letter-spacing:.06em}
.mn .mkeys dt{display:flex;gap:4px;justify-content:flex-end;flex-wrap:wrap}
.mn .mkeys dd{margin:0;display:flex;flex-direction:column}
.mn .mkeys kbd{display:inline-grid;place-items:center;min-width:26px;height:26px;padding:0 7px;font-size:13px;color:var(--snow);border:1px solid rgba(230,220,196,.35);background:rgba(10,9,8,.5);border-radius:2px}
.mn .mkeys dd .en{font:italic 400 12px var(--fell);color:var(--mute);letter-spacing:.04em}
.mn .left{position:absolute;left:clamp(20px,6vw,96px);top:0;bottom:0;width:min(320px,40vw);display:flex;flex-direction:column;justify-content:center;gap:24px;padding:24px 0}
.mn .ph .jp{display:block;font:700 clamp(30px,3.4vw,44px) var(--f-jfest);letter-spacing:.24em;color:var(--snow);text-shadow:0 0 24px rgba(255,180,90,.25)}
.mn .ph .en{display:block;font:400 clamp(20px,2vw,26px) var(--f-black);color:var(--amber);margin-top:2px}
.mn .tabs{display:flex;flex-direction:column;align-items:flex-start;gap:2px}
.mn .tabs .a-item{padding:7px 0 9px}
.mn .tabs .a-item[data-sub]{margin-top:8px}
.mn .tabs .a-item[data-sub] .jp{font-size:14px;font-weight:700}
.mn .tabs .a-item.cur .ink{transform:scaleX(.6);opacity:.45}
.mn .tabs .a-item.cur.sel .ink{transform:scaleX(1);opacity:1}
.mn .tabs .a-item.cur .jp{color:rgba(255,244,222,.8)}
.mn[data-deep] .tabs .a-item.cur.sel .ink{transform:scaleX(.6);opacity:.45}
.mn .pobj{border-top:1px solid var(--hair);padding-top:14px;max-width:290px}
.mn .pobj .oh{font:400 11px var(--fell);letter-spacing:.32em;text-transform:uppercase;color:var(--gold)}
.mn .pobj .oh .jp{font:500 12px var(--f-jbody);letter-spacing:.2em;margin-right:10px;color:var(--gold)}
.mn .pobj .ot{margin:6px 0 8px;font:500 16px/1.6 var(--f-jbody);letter-spacing:.08em;color:var(--ink)}
.mn .pobj .lg{display:flex;align-items:center;gap:12px;font:500 14px var(--f-jbody);color:var(--mute)}
.mn .pobj .num{font:500 16px var(--f-jbody);color:var(--ivory)}
.mn .pips{display:inline-flex;gap:4px;vertical-align:middle}
.mn .pips i{display:block;width:9px;height:9px;transform:rotate(45deg);border:1px solid rgba(230,220,196,.45)}
.mn .pips i.on{background:var(--red-2);border-color:var(--red-2);box-shadow:0 0 6px rgba(194,58,47,.6)}
.mn .panes{position:absolute;left:calc(clamp(20px,6vw,96px) + min(320px,40vw) + clamp(24px,5vw,80px));right:clamp(20px,6vw,96px);top:8vh;bottom:10vh;display:flex;align-items:center}
.mn .pane{width:100%;max-width:580px;padding:26px 32px 28px;background:linear-gradient(90deg,rgba(10,9,8,.72),rgba(10,9,8,.42));border-left:1px solid rgba(240,178,94,.35);box-shadow:inset 0 1px 0 rgba(230,220,196,.08)}
.mn .pane.is-on{animation:mnPane .3s cubic-bezier(.2,.7,.2,1)}
@keyframes mnPane{from{opacity:0;transform:translateX(10px)}}
.mn .pane p{margin:0 0 10px;font:500 15px/1.9 var(--f-jbody);color:var(--ink);letter-spacing:.06em}
.mn .pane p .en{display:block;font:italic 400 13px var(--fell);color:var(--mute);letter-spacing:.03em}
.mn .pane kbd{border:1px solid var(--hair);padding:0 6px;margin:0 3px;font-size:13px}
.mn .confirm .q{font:400 26px var(--f-jfear);letter-spacing:.2em;color:var(--snow);margin-bottom:8px}
.mn .cbtns{display:flex;gap:30px;margin-top:18px}
.mn .cb{position:relative;display:flex;align-items:baseline;gap:10px;padding:6px 0 8px;font:700 18px var(--f-jfest);letter-spacing:.12em;color:rgba(236,228,210,.6);outline:none;cursor:pointer}
.mn .cb small{font:400 11px var(--fell);letter-spacing:.26em;text-transform:uppercase;color:var(--mute)}
.mn .cb::after{content:"";position:absolute;left:-6px;right:-6px;bottom:0;height:2px;transform:scaleX(0);transform-origin:0 50%;background:linear-gradient(90deg,var(--amber),transparent);transition:transform .3s;filter:url(#bleed)}
.mn .cb.sel{color:#fff4de}.mn .cb.sel::after{transform:scaleX(1)}
.mn .cb.yes.sel{color:#ffb4a8}.mn .cb.yes::after{background:linear-gradient(90deg,var(--red-2),transparent)}
.mn .cb:focus-visible{text-shadow:0 0 14px rgba(255,180,90,.5)}
/* pause: the frozen game frame, blurred and darkened; slow snow over it and a vignette that breathes */
#stage canvas{transition:filter .4s ease}
body.is-paused #stage canvas{filter:blur(6px) brightness(.5) saturate(.8)}
#pause.mn{background:rgba(4,3,3,.18)}
.mn .psnow{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.mn .vig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse 75% 70% at 50% 50%,transparent 35%,rgba(0,0,0,.78) 100%);animation:mnBreathe 9s ease-in-out infinite}
@keyframes mnBreathe{0%,100%{opacity:.5}50%{opacity:1}}
@media (max-width:760px){
  .mn{overflow-y:auto}
  .mn .col,.mn .left,.mn .panes,.mn .foot{position:relative;left:auto;right:auto;top:auto;bottom:auto;width:auto}
  .mn .scr{position:relative;min-height:100%}
  .mn .col{padding:28px 18px 24px 30px}.mn .foot{padding:0 18px 24px 30px;flex-direction:column;align-items:flex-start}.mn .hints{display:none}
  .mn .left{padding:24px 18px 0 30px;gap:16px}.mn .panes{padding:16px}.mn .set{grid-template-columns:1fr}.mn .a-item .en{display:none}
}
@media (max-height:640px) and (min-width:761px){.mn h1{font-size:56px}.mn .menu{margin-top:14px}.mn .a-item{padding:5px 0 7px}.mn .left{gap:14px}}
@media (prefers-reduced-motion:reduce){.mn .grain,.mn .vig,.mn .pane.is-on,.mn .a-item:focus-visible .mk{animation:none!important}.mn *{transition-duration:.06s!important}.mn .vig{opacity:.75}}
`;

// ---------- engine ----------
export function createMenus(api) {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const SET = { ...DEFAULTS, quality: getQuality() };
  try { const j = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k of Object.keys(DEFAULTS)) { const d = DEFS[k]; if (d.kind === 'range' ? Number.isFinite(j[k]) : d.opts.some(o => o[0] === j[k])) SET[k] = j[k]; } } catch (e) { /* storage blocked */ }
  const save = () => { try { const o = {}; for (const k of Object.keys(DEFAULTS)) o[k] = SET[k]; localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* ignore */ } };
  let layer = null, kbdMode = false, openTs = 0;
  const rootEl = () => (layer ? document.getElementById(layer) : null);
  const scr = () => { const r = rootEl(); return r && $('.scr', r); };
  addEventListener('keydown', () => { kbdMode = true; }, true); addEventListener('pointerdown', () => { kbdMode = false; }, true);

  const panelEl = (s) => $(`[data-pnl="${s.dataset.panel}"]`, s);
  const items = (s) => { const p = panelEl(s); return p ? $$('[data-item]', p).filter(e => e.getClientRects().length) : []; };
  function showTab(s, tab) {
    s.dataset.tab = tab;
    $$('.pane', s).forEach(p => { const on = p.dataset.pane === tab; if (on && !p.classList.contains('is-on')) { p.classList.remove('is-on'); void p.offsetWidth; } p.classList.toggle('is-on', on); });
    $$('[data-tab]', s).forEach(t => t.setAttribute('aria-selected', t.dataset.tab === tab));
  }
  function select(el, { focus = true } = {}) {
    const s = scr(); if (!s || !el) return;
    const pnl = el.closest('[data-pnl]'); if (pnl && pnl.dataset.pnl !== s.dataset.panel) s.dataset.panel = pnl.dataset.pnl;
    $$('.sel', s).forEach(e => e !== el && e.classList.remove('sel')); el.classList.add('sel');
    if (el.dataset.tab && s.dataset.tab !== el.dataset.tab) showTab(s, el.dataset.tab);
    if (el.dataset.tab) $$('[data-tab]', s).forEach(t => t.classList.toggle('cur', t === el));
    rootEl().toggleAttribute('data-deep', /^p-/.test(s.dataset.panel));
    if (focus && document.activeElement !== el) el.focus({ preventScroll: !matchMedia('(max-width:760px)').matches });
  }
  function setPanel(name, pick) {
    const s = scr(); s.dataset.panel = name;
    $$('.swap', s).forEach(w => w.classList.toggle('is-on', w.dataset.pnl === name));
    const it = items(s); select((pick && it.find(pick)) || it[0]);
  }
  const move = (d) => { const s = scr(); if (!s) return; const it = items(s); if (!it.length) return; const i = it.indexOf($('.sel', panelEl(s))); select(it[(i + d + it.length) % it.length] || it[0]); };
  const cur = () => { const s = scr(); return s && ($('.sel', panelEl(s)) || null); };
  let opener = null;
  function backToTabs() { const s = scr(); const tab = s.dataset.tab; s.dataset.panel = 'tabs'; select($(`[data-pnl=tabs] [data-tab="${tab}"]`, s)); }

  function activate(el) {
    if (!el) return;
    const s = scr(), a = el.dataset.act;
    if (el.classList.contains('set')) { if (el.dataset.kind === 'seg') adjust(el, 1, true); return; }
    if (a === 'start') api.start();
    else if (a === 'tut') { api.tutorial(); const en = $('.en', el); if (en) { en.textContent = '✓ 次の配達で、もう一度やります'; } }
    else if (a && a.startsWith('open:')) { opener = a; setPanel(a.slice(5)); }
    else if (a === 'back') setPanel('main', e => e.dataset.act === opener);
    else if (a === 'resume') api.resume();
    else if (a === 'settings' && el.dataset.tab) setPanel('p-settings');
    else if (a === 'restart' && el.dataset.tab) setPanel('p-restart', e => e.dataset.act === 'restart-no');
    else if (a === 'restart-no') backToTabs();
    else if (a === 'restart-yes') api.restart();
    void s;
  }
  function escape() {
    const s = scr(); if (!s) return; const p = s.dataset.panel;
    if (layer === 'title') { if (p !== 'main') setPanel('main', e => e.dataset.act === opener); }
    else if (p === 'tabs') api.resume(); else backToTabs();
  }

  // ----- settings -----
  function setValue(k, v, persist = true) {
    SET[k] = v; if (k === 'quality') setQuality(v); else { api.apply(k, v); if (persist) save(); }
    syncSettings();
  }
  function adjust(el, dir, wrap) {
    const k = el.dataset.key, d = DEFS[k];
    if (d.kind === 'range') setValue(k, Math.max(d.min, Math.min(d.max, SET[k] + dir * d.step)));
    else { const o = d.opts.map(x => x[0]); let i = o.indexOf(SET[k]) + dir; i = wrap ? (i + o.length) % o.length : Math.max(0, Math.min(o.length - 1, i)); setValue(k, o[i]); }
  }
  function syncSettings() {
    SET.quality = getQuality();
    $$('.set').forEach(r => {
      const k = r.dataset.key, d = DEFS[k];
      if (d.kind === 'range') { const f = (SET[k] - d.min) / (d.max - d.min); r.style.setProperty('--v', (f * 100) + '%'); $('output', r).textContent = SET[k]; r.setAttribute('aria-valuenow', SET[k]); }
      else $$('.sg', r).forEach(b => b.setAttribute('aria-checked', b.dataset.v === SET[k]));
    });
  }
  addEventListener('qualitychange', syncSettings);

  document.addEventListener('click', (e) => {
    if (!layer || !rootEl().contains(e.target)) return;
    const b = e.target.closest('.sg');
    if (b) { const r = b.closest('.set'); setValue(r.dataset.key, b.dataset.v); select(r); return; }
    const it = e.target.closest('[data-item]');
    if (it && !it.classList.contains('set')) { select(it); activate(it); }
  });
  document.addEventListener('pointerdown', (e) => {
    if (!layer || !rootEl().contains(e.target)) return;
    const bar = e.target.closest('[data-bar]'); if (!bar) return;
    const r = bar.closest('.set'); select(r);
    const set = (ev) => { const rc = bar.getBoundingClientRect(), d = DEFS[r.dataset.key]; const f = Math.max(0, Math.min(1, (ev.clientX - rc.left) / rc.width)); setValue(r.dataset.key, Math.round((d.min + f * (d.max - d.min)) / d.step) * d.step); };
    set(e); bar.setPointerCapture(e.pointerId);
    const mv = (ev) => set(ev), up = () => { bar.removeEventListener('pointermove', mv); bar.removeEventListener('pointerup', up); };
    bar.addEventListener('pointermove', mv); bar.addEventListener('pointerup', up);
  });
  document.addEventListener('mousemove', (e) => {
    if (!layer || (e.movementX === 0 && e.movementY === 0)) return;
    const it = e.target.closest && e.target.closest('[data-item]'); const s = scr();
    if (!it || !s || !s.contains(it)) return; if (!it.classList.contains('sel')) select(it, { focus: true });
  });
  document.addEventListener('focusin', (e) => { const it = e.target.closest && e.target.closest('[data-item]'); const s = scr(); if (it && s && s.contains(it) && !it.classList.contains('sel')) select(it, { focus: false }); });

  addEventListener('keydown', (e) => {
    if (!layer || e.ctrlKey || e.metaKey || e.altKey || e.timeStamp <= openTs) return;   // a key that opened the screen (debug Esc) must not also act on it
    const k = e.key, c = cur(), s = scr(); if (!s) return;
    const up = k === 'ArrowUp' || k === 'w' || k === 'W', dn = k === 'ArrowDown' || k === 's' || k === 'S', lf = k === 'ArrowLeft' || k === 'a' || k === 'A', rt = k === 'ArrowRight' || k === 'd' || k === 'D';
    const inConfirm = s.dataset.panel === 'p-restart';
    if (up || dn) { e.preventDefault(); move(up ? -1 : 1); }
    else if (lf || rt) {
      e.preventDefault();
      if (c && c.classList.contains('set')) adjust(c, lf ? -1 : 1, false);
      else if (inConfirm) move(lf ? -1 : 1);
      else if (rt && c && (c.dataset.tab === 'settings' || c.dataset.tab === 'restart')) activate(c);
      else if (lf && s.dataset.panel.startsWith('p-')) backToTabs();
    } else if (k === 'Enter' || k === ' ') { e.preventDefault(); if (!e.repeat) activate(c); }
    else if (k === 'Escape') { e.preventDefault(); if (!e.repeat) escape(); }
  });

  // ----- ambient dread: the lamplight underline gutters now and then; once in a while the tagline tells the truth for an instant -----
  const timers = [];
  const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); };
  function dreadLoop() {
    timers.splice(0).forEach(clearTimeout);
    if (RM.matches || !layer) return;
    const gutter = () => { const ink = $('.a-item.sel .ink'); if (ink && rootEl() && !document.hidden) { ink.classList.remove('gutter'); void ink.offsetWidth; ink.classList.add('gutter'); later(() => ink.classList.remove('gutter'), 950); } later(gutter, 7000 + Math.random() * 9000); };
    later(gutter, 5000 + Math.random() * 4000);
    if (layer === 'title') {
      const tag = $('#mnTag'), glitch = () => {
        if (tag && $('.swap.is-on', scr())?.dataset.pnl === 'main') { tag.innerHTML = TAG('見られている'); tag.classList.add('glitch'); later(() => { tag.innerHTML = TAG('見られてはいけない'); tag.classList.remove('glitch'); }, 130 + Math.random() * 90); }
        later(glitch, 34000 + Math.random() * 12000);
      };
      later(glitch, 22000 + Math.random() * 16000);
    }
  }

  // ----- pause snow (2D canvas over the blurred frame) -----
  let snowRaf = 0;
  function snow() {
    const cv = $('#pause .psnow'); if (!cv) return; const x = cv.getContext('2d');
    const fl = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), p: Math.random() * 6.28 }));
    let last = performance.now();
    const f = (now) => {
      if (layer !== 'pause') { snowRaf = 0; return; } snowRaf = requestAnimationFrame(f);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const r = Math.min(devicePixelRatio || 1, 1.5) * 0.75, w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      x.clearRect(0, 0, w, h); x.fillStyle = '#fff';
      for (const p of fl) {
        const z = 0.3 + p.z * 0.7;
        if (!RM.matches) { p.y += dt * (0.014 + 0.036 * z); p.x += dt * (0.003 + 0.005 * Math.sin(now * 0.0006 + p.p)); if (p.y > 1.05) { p.y = -0.05; p.x = Math.random(); } if (p.x > 1.05) p.x = -0.05; }
        x.globalAlpha = 0.22 + 0.5 * z * z; x.beginPath(); x.arc(p.x * w, p.y * h, (0.6 + z * z * 2.4) * (w / 1280 + 0.4), 0, 6.283); x.fill();
      }
      x.globalAlpha = 1;
    };
    if (!snowRaf) snowRaf = requestAnimationFrame(f);
  }

  const menus = {
    SET, get layer() { return layer; },
    open(name) {
      layer = name; openTs = performance.now(); const r = rootEl(); r.hidden = false; document.body.classList.toggle('is-paused', name === 'pause');
      const s = scr(); s.dataset.panel = name === 'title' ? 'main' : 'tabs'; $$('.sel', s).forEach(e => e.classList.remove('sel'));
      if (name === 'title') { $$('.swap', s).forEach(w => w.classList.toggle('is-on', w.dataset.pnl === 'main')); }
      else { showTab(s, 'resume'); const en = $('[data-sub] .en', s); if (en) en.textContent = 'Tutorial'; }
      syncSettings();
      select(name === 'title' ? $('[data-act=start]', s) : $('[data-tab=resume]', s), { focus: true });
      if (name === 'pause') snow();
      dreadLoop();
    },
    close() { const r = rootEl(); if (r) r.hidden = true; layer = null; document.body.classList.remove('is-paused'); timers.splice(0).forEach(clearTimeout); },
    setPause(o) {   // the real objective + ledger count for the left block
      const left = $('#pobj'); if (!left) return;
      left.innerHTML = `<div class="oh"><span class="jp">現在の目標</span>Objective</div><p class="ot" style="margin:6px 0 8px">${o.text}</p><div class="lg"><span class="jp">帳簿</span><span class="num">${o.ledger}/${o.total}</span><span class="pips" aria-label="帳簿 ${o.ledger}/${o.total}">${Array.from({ length: o.total }, (_, i) => `<i class="${i < o.ledger ? 'on' : ''}"></i>`).join('')}</span></div>`;
      const n = $('#restartNote'); if (n) n.firstChild.textContent = o.ledger > 0 ? `今夜の配達記録（帳簿 ${o.ledger}/${o.total}）は消えてしまいます。` : '今夜の配達記録は消えてしまいます。';
    },
    init() { for (const k of Object.keys(DEFAULTS)) api.apply(k, SET[k]); syncSettings(); },
  };
  RM.addEventListener?.('change', dreadLoop);
  return menus;
}
