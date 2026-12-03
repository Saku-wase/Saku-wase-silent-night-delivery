// Loading screen shown after Start while models / shader prewarm are still running.
// Self-contained: inline CSS + SVG, no assets. Two bottom-right progress widgets (candy cane + present, Santa's sleigh on fairy lights), one picked per showing.

const TIPS = [
  // gameplay hints (each one matches what the game actually does)
  ['TIP', 'Hold C to crouch. Your footsteps all but vanish, and you can slip into hiding places.'],
  ['TIP', 'Don’t run. Hold Shift and the bells on your robe ring out through the whole house.'],
  ['TIP', 'Press E at the tree and hold it for a moment to lay your first present beneath it.'],
  ['TIP', 'Upstairs, read Emily’s letter in the stocking first. Then hold E to slip the present inside.'],
  ['TIP', 'Listen for Emily’s voice: humming, mumbling, a giggle. It carries through the house, so you can tell roughly where she is.'],
  ['TIP', 'Wardrobe, grandfather clock, curtain, pantry or toy chest: press E to hide, and E again to come out.'],
  ['TIP', 'If Emily wakes and gets up, hide at once and stay still until she goes back to the sofa.'],
  ['TIP', 'Bright rooms give you away faster. Keep to the shadows and stay low.'],
  ['TIP', 'The eye on the screen fills as Emily notices you. Break her line of sight before it is full.'],
  ['TIP', 'There is no way in at No. 28. Find a ladder down the lane, carry it back, lean it on the wall (E), then climb. W and S take you up and down.'],
  ['TIP', 'Two of the stairs creak underfoot. Crouching makes the boards quieter, so take them slowly.'],
  ['TIP', 'Both presents delivered? Go back to the fireplace and press E to climb out by the chimney. If you are caught, you restart from your last delivery.'],
  // Christmas and Victorian London
  ['DID YOU KNOW?', 'Christmas crackers were invented in London by the confectioner Tom Smith, around 1847. He added the “snap” to his sugared almonds wrapped in twists of paper.'],
  ['DID YOU KNOW?', 'In 1848 the Illustrated London News printed an engraving of Queen Victoria, Prince Albert and their children around a Christmas tree. Soon trees stood in homes across Britain.'],
  ['DID YOU KNOW?', 'Charles Dickens published A Christmas Carol in December 1843. Its popularity helped shape how the Victorians kept Christmas.'],
  ['DID YOU KNOW?', 'The first commercial Christmas card was commissioned by Henry Cole in London in 1843. It was a hand-coloured print, sold for a shilling.'],
  ['DID YOU KNOW?', 'Boxing Day, 26 December, takes its name from the “Christmas box”: the gifts and money given to servants and tradesmen.'],
  ['DID YOU KNOW?', 'Victorian families made their Christmas pudding weeks ahead, on “Stir-up Sunday” before Advent. Everyone took a turn stirring and made a wish.'],
  ['DID YOU KNOW?', 'A plum pudding contained no plums. “Plum” was the old word for dried fruit such as raisins. It came to the table with a sprig of holly on top.'],
  ['DID YOU KNOW?', 'Children hung stockings by the fireplace on Christmas Eve. An orange, some nuts and a few sweets in the toe made a treasured Victorian treat.'],
  ['DID YOU KNOW?', 'Gas street lamps lit London’s streets, and lamplighters went round at dusk with long poles to light them one by one.'],
  ['DID YOU KNOW?', 'London’s thick winter fogs, thickened by coal smoke, were nicknamed “pea-soupers” for their yellowish colour.'],
  ['DID YOU KNOW?', 'Chimney sweeps were thought to bring good luck. Meeting one on your wedding day was an old British superstition.'],
  ['DID YOU KNOW?', 'Mince pies once held minced meat along with the fruit and spices. By Victorian times the recipe was growing sweeter.'],
  ['DID YOU KNOW?', 'William Sandys’s 1833 collection of carols helped revive old English favourites like “God Rest Ye Merry, Gentlemen”.'],
];

const CSS = `
#loading{z-index:30;color:var(--ivory,#e6dcc4);overflow:hidden;opacity:1;transition:opacity .3s ease;
  --ld-red:#c8312b;--ld-cream:#f6efe0;--ld-gold:var(--gold,#b89a5e)}
#loading.out{opacity:0;pointer-events:none}
#loading .ld-bg{position:absolute;inset:0;background:
  radial-gradient(ellipse at 50% 42%,rgba(46,52,62,.55) 0,rgba(22,30,44,.0) 62%),
  radial-gradient(ellipse at 50% 46%,#16202f 0,#0d141f 52%,#06080d 100%)}
#loading .ld-bg::after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(60,40,18,0) 40%,rgba(28,18,8,.55) 78%,rgba(8,5,2,.88) 100%);mix-blend-mode:multiply}
#loading .ld-snow{position:absolute;inset:0;pointer-events:none}
#loading .ld-snow i{position:absolute;top:-4vh;left:var(--x);width:var(--s);height:var(--s);border-radius:50%;background:#e9eef5;opacity:var(--o);
  animation:ldFall var(--d) linear var(--dl) infinite;will-change:transform}
@keyframes ldFall{from{transform:translate3d(0,-6vh,0)}to{transform:translate3d(var(--dx),108vh,0)}}
#loading .ld-page{position:relative;height:100%;display:flex;flex-direction:column;box-sizing:border-box;padding:clamp(16px,3.2vh,34px) 16px clamp(14px,3vh,32px)}
#loading .ld-top{text-align:center}
#loading .ld-eyebrow{font:500 10px var(--f-cap,Georgia,serif);letter-spacing:.42em;margin-right:-.42em;color:var(--ld-gold);text-transform:uppercase;opacity:.85}
#loading .ld-title{margin-top:6px;font:400 clamp(15px,2.2vw,22px) var(--f-cap,Georgia,serif);letter-spacing:.28em;margin-right:-.28em;color:var(--ivory,#e6dcc4);text-transform:uppercase;text-shadow:0 2px 14px rgba(0,0,0,.8)}
#loading .ld-rule{width:min(220px,50%);height:1px;margin:10px auto 0;background:linear-gradient(90deg,transparent,var(--ld-gold),transparent);opacity:.6}
#loading .ld-mid{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;min-height:0;padding:12px 8px}
#loading .ld-tips{display:grid;width:min(36rem,100%)}
#loading .ld-tip{grid-area:1/1;text-align:center;opacity:0;transition:opacity .9s ease;display:flex;flex-direction:column;gap:12px;align-items:center}
#loading .ld-tip.on{opacity:1}
#loading .ld-lab{font:500 11px var(--f-cap,Georgia,serif);letter-spacing:.4em;margin-right:-.4em;color:var(--ld-gold);display:flex;align-items:center;gap:12px}
#loading .ld-lab::before,#loading .ld-lab::after{content:"";width:28px;height:1px;background:var(--ld-gold);opacity:.55}
#loading .ld-txt{font:italic 500 clamp(20px,2.5vw,29px)/1.5 var(--f-roman,"Cormorant Garamond",Georgia,serif);color:var(--ink,#ece4d2);text-shadow:0 1px 8px rgba(0,0,0,.85);text-wrap:balance}
#loading .ld-click{font:500 15px var(--f-cap,Georgia,serif);letter-spacing:.34em;margin-right:-.34em;text-transform:uppercase;color:var(--ivory,#e6dcc4);
  border-top:1px solid var(--hair,rgba(230,220,196,.38));border-bottom:1px solid var(--hair,rgba(230,220,196,.38));padding:9px 22px;cursor:pointer;animation:ldPulse 1.6s ease-in-out infinite}
@keyframes ldPulse{50%{opacity:.45}}
#loading .ld-ui{align-self:flex-end;width:min(380px,100%);margin-right:clamp(0px,2.5vw,40px)}
#loading .ld-word{font:italic 600 clamp(24px,3vw,32px)/1 var(--f-roman,"Cormorant Garamond",Georgia,serif);letter-spacing:.04em;color:#f3e6c8;text-shadow:0 0 14px rgba(200,49,43,.45),0 2px 4px #000;display:flex;align-items:baseline;gap:1px;margin-bottom:10px}
#loading .ld-word .dots i{font-style:normal;animation:ldDot 1.2s infinite both}
#loading .ld-word .dots i:nth-child(2){animation-delay:.2s}#loading .ld-word .dots i:nth-child(3){animation-delay:.4s}
@keyframes ldDot{0%,70%,100%{opacity:.15;transform:translateY(0)}35%{opacity:1;transform:translateY(-3px)}}
#loading .ld-pct{margin-left:auto;font:500 13px var(--f-sc,Georgia,serif);letter-spacing:.14em;color:var(--mute,#9d937f);font-variant-numeric:lining-nums tabular-nums}
/* A: candy cane bar + wobbling present */
#loading .ld-cr{display:flex;align-items:center;gap:12px}
#loading .ld-bar{position:relative;flex:1;height:18px;border-radius:9px;background:rgba(246,239,224,.1);box-shadow:inset 0 0 0 1px rgba(246,239,224,.28),inset 0 2px 4px rgba(0,0,0,.6);overflow:hidden}
#loading .ld-fill{position:absolute;inset:0;border-radius:9px;clip-path:inset(0 calc((1 - var(--p,0))*100%) 0 0);
  background:repeating-linear-gradient(-45deg,var(--ld-red) 0 9px,var(--ld-cream) 9px 18px);background-size:25.456px 100%;animation:ldStripe .9s linear infinite}
#loading .ld-fill::after{content:"";position:absolute;inset:0;border-radius:9px;background:linear-gradient(rgba(255,255,255,.4),rgba(255,255,255,0) 45%,rgba(0,0,0,.22))}
@keyframes ldStripe{to{background-position:25.456px 0}}
#loading .ld-gift{width:38px;height:38px;flex:none;transform-origin:50% 100%;animation:ldWobble 1.5s ease-in-out infinite;filter:drop-shadow(0 3px 4px rgba(0,0,0,.6))}
@keyframes ldWobble{0%,100%{transform:rotate(0)}12%{transform:rotate(-9deg) translateY(-2px)}24%{transform:rotate(8deg)}36%{transform:rotate(-5deg)}48%{transform:rotate(3deg)}60%{transform:rotate(0)}}
/* B: sleigh along a string of fairy lights */
#loading .ld-track{position:relative;height:78px}
#loading .ld-sleigh{position:absolute;bottom:22px;left:calc(var(--p,0)*(100% - 104px));width:104px;height:50px;animation:ldBob 2.4s ease-in-out infinite;filter:drop-shadow(0 0 6px rgba(255,200,120,.35))}
@keyframes ldBob{50%{transform:translateY(-4px) rotate(-1.5deg)}}
#loading .ld-string{position:absolute;left:0;right:0;bottom:0;height:22px;display:flex;justify-content:space-between;padding:0 3px}
#loading .ld-string::before{content:"";position:absolute;left:0;right:0;top:2px;height:1px;background:rgba(150,130,90,.7)}
#loading .ld-string b{position:relative;display:block;width:9px;height:13px;margin-top:3px;border-radius:50% 50% 50% 50%/38% 38% 62% 62%;background:#2b251a;box-shadow:inset 0 0 0 1px rgba(255,255,255,.07);transition:background .45s,box-shadow .45s}
#loading .ld-string b::before{content:"";position:absolute;left:2px;right:2px;top:-4px;height:4px;background:#4a4030;border-radius:1px}
#loading .ld-string b.lit{background:var(--c);box-shadow:0 0 7px 2px var(--c),0 0 18px 4px color-mix(in srgb,var(--c) 45%,transparent)}
@media (prefers-reduced-motion:reduce){#loading .ld-snow{display:none}#loading .ld-fill,#loading .ld-gift,#loading .ld-sleigh{animation:none}#loading .ld-tip{transition:none}}
@media (max-width:520px){#loading .ld-ui{margin-right:0}}
`;

const GIFT = `<svg class="ld-gift" viewBox="0 0 40 40" aria-hidden="true">
  <rect x="6" y="17" width="28" height="20" rx="1.5" fill="#9e2b25"/><rect x="3" y="11" width="34" height="8" rx="1.5" fill="#b8352e"/>
  <rect x="18" y="11" width="4" height="26" fill="#d7b76a"/><rect x="3" y="13.5" width="34" height="3" fill="#d7b76a" opacity=".0"/>
  <path d="M20 11C14 2 6 5 11 10c3 2 7 1 9 1z" fill="#e0c47a"/><path d="M20 11C26 2 34 5 29 10c-3 2-7 1-9 1z" fill="#e0c47a"/><circle cx="20" cy="10.5" r="2.4" fill="#c9a24e"/>
  <rect x="6" y="17" width="28" height="3" fill="#000" opacity=".18"/></svg>`;

const SLEIGH = `<svg class="ld-sleigh" viewBox="0 0 120 58" aria-hidden="true" fill="#0a0806" stroke="#d8b46c" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">
  <path d="M4 50c-3-5 1-8 6-7h40" fill="none" stroke-width="2"/><path d="M14 43V36M38 43V36" fill="none"/>
  <path d="M8 36L10 22q9 5 19 2 8-3 12-10l3 12q0 8-4 10z"/>
  <circle cx="19" cy="17" r="6"/><path d="M13 15q6-6 12 0" fill="none"/>
  <path d="M42 28Q60 24 72 33" fill="none"/>
  <path d="M70 28q10-6 22-1l4 5-6 6-4 8M70 28l-3 8-2 12M92 27l3-9q4-3 7-2l1 5q-2 3-5 4" />
  <ellipse cx="82" cy="31" rx="13" ry="7"/><path d="M80 38l-2 14M88 38l3 14M72 36l-3 14"/>
  <path d="M97 16l-2-9M97 16l5-6M97 16l8-1M95 10l-4-3" fill="none"/>
  <circle cx="104" cy="22" r="2.4" fill="#e23b2e" stroke="#ff9a7a" stroke-width=".6"/></svg>`;

const BULB_COLORS = ['#ff4a3a', '#ffb347', '#ffd76a', '#ff7a8a', '#7dd98a', '#ffb347'];
const word = (pct) => `<div class="ld-word">Loading<span class="dots"><i>.</i><i>.</i><i>.</i></span>${pct ? '<span class="ld-pct" data-pct>0%</span>' : ''}</div>`;
const CANDY = `${word(true)}<div class="ld-cr"><div class="ld-bar"><div class="ld-fill"></div></div>${GIFT}</div>`;
const NBULB = 14;
const SLEIGH_UI = `${word(true)}<div class="ld-track">${SLEIGH}<div class="ld-string">${Array.from({ length: NBULB }, (_, i) => `<b style="--c:${BULB_COLORS[i % BULB_COLORS.length]}"></b>`).join('')}</div></div>`;

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function createLoading({ onBegin } = {}) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.className = 'layer click'; el.id = 'loading'; el.hidden = true;
  const flakes = Array.from({ length: 38 }, () => {
    const s = (1.5 + Math.random() * 2.5).toFixed(1);
    return `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--s:${s}px;--o:${(0.25 + Math.random() * 0.5).toFixed(2)};--d:${(9 + Math.random() * 9).toFixed(1)}s;--dl:${(-Math.random() * 18).toFixed(1)}s;--dx:${((Math.random() - 0.5) * 18).toFixed(1)}vw"></i>`;
  }).join('');
  el.innerHTML = `<div class="ld-bg"></div><div class="ld-snow">${flakes}</div>
    <div class="ld-page">
      <div class="ld-top"><div class="ld-eyebrow">Whitechapel &nbsp;&middot;&nbsp; Christmas Eve, 1888</div><div class="ld-title">Silent Night Delivery</div><div class="ld-rule"></div></div>
      <div class="ld-mid"><div class="ld-tips" aria-live="polite"><div class="ld-tip"><div class="ld-lab"></div><div class="ld-txt"></div></div><div class="ld-tip"><div class="ld-lab"></div><div class="ld-txt"></div></div></div>
        <div class="ld-click" role="button" tabindex="0" hidden>Click to begin</div></div>
      <div class="ld-ui" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></div>
    </div>`;
  (document.getElementById('app') || document.body).appendChild(el);
  const ui = el.querySelector('.ld-ui'), tips = [...el.querySelectorAll('.ld-tip')], clickEl = el.querySelector('.ld-click');

  let target = 0.02, disp = 0, raf = 0, tipTimer = 0, last = 0, deck = [], lastTip = -1, cur = 0, variant = 'candy', bulbs = [], pctEl = null, fullCb = null, shown = false, lastPct = -1;

  function nextTip() {
    if (!deck.length) { deck = shuffle(TIPS.map((_, i) => i)); if (deck.length > 1 && deck[deck.length - 1] === lastTip) deck.unshift(deck.pop()); }
    const i = deck.pop(); lastTip = i;
    const [lab, txt] = TIPS[i], nxt = tips[cur ^ 1], old = tips[cur];
    nxt.querySelector('.ld-lab').textContent = lab; nxt.querySelector('.ld-txt').textContent = txt;
    old.classList.remove('on'); nxt.classList.add('on'); cur ^= 1;
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now;
    if (target > disp) disp = Math.min(target, Math.max(disp, disp + (target - disp) * Math.min(1, dt * 4) + 0.0005));   // eased, never backwards
    el.style.setProperty('--p', disp.toFixed(4)); el.dataset.p = disp.toFixed(4);
    const pc = Math.floor(disp * 100);
    if (pc !== lastPct) { lastPct = pc; if (pctEl) pctEl.textContent = pc + '%'; ui.setAttribute('aria-valuenow', pc); }
    if (variant === 'sleigh') for (let i = 0; i < bulbs.length; i++) { const on = disp >= (i + 0.5) / NBULB - 0.02; if (on !== bulbs[i].lit) { bulbs[i].lit = on; bulbs[i].el.classList.toggle('lit', on); } }
    if (fullCb && disp >= 0.995) { const f = fullCb; fullCb = null; f(); }
  }
  clickEl.addEventListener('click', () => onBegin && onBegin());
  clickEl.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') onBegin && onBegin(); });

  return {
    el,
    get visible() { return shown; },
    show() {
      const m = /[?&]loadvariant=(candy|sleigh)/.exec(location.search);
      variant = m ? m[1] : (Math.random() < 0.5 ? 'candy' : 'sleigh');
      ui.innerHTML = variant === 'candy' ? CANDY : SLEIGH_UI; el.dataset.variant = variant;
      pctEl = ui.querySelector('[data-pct]'); bulbs = [...ui.querySelectorAll('.ld-string b')].map(b => ({ el: b, lit: false })); lastPct = -1;
      clickEl.hidden = true; el.classList.remove('out'); el.hidden = false; shown = true;
      nextTip(); clearInterval(tipTimer); tipTimer = setInterval(nextTip, 6000);
      last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    },
    // overall progress 0..1 from the real loading steps; only ever moves forward
    setTarget(p) { if (p > target) target = Math.min(1, p); },
    whenFull(cb) { fullCb = cb; },
    askClick() { clickEl.hidden = false; try { clickEl.focus({ preventScroll: true }); } catch (e) { /* ignore */ } },
    hide(ms = 300) {
      el.classList.add('out'); shown = false; clearInterval(tipTimer);
      setTimeout(() => { if (!shown) { el.hidden = true; cancelAnimationFrame(raf); } }, ms + 30);
    },
  };
}
