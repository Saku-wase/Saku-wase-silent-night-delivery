// the 4 key-phase screenshots (960x540): info text, sleigh approach, Santa POV, parked sleigh after start
const L = require('./op2_lib.cjs'); const OUT = process.argv[2];
(async () => {
  const { b, p, errs } = await L.open('medium', '&notutorial');
  await p.evaluate(() => __snd.start()); await p.waitForFunction(() => __snd.opening.active, null, { timeout: 60000 });
  const shot = async (t, n) => { await p.evaluate(t => { __snd.opening.paused = true; __snd.opening.t = t; }, t); await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/op2_${n}.png` }); };
  await shot(10.5, 'info'); await shot(+(process.argv[3] || 27), 'approach'); await shot(+(process.argv[4] || 36), 'pov');
  await p.evaluate(() => { __snd.opening.paused = false; __snd.opening.finish(true); }); await p.waitForFunction(() => __snd.G.state === 'play', null, { timeout: 30000 });
  await p.evaluate(() => { __snd.player.yaw = Math.PI / 2 + 0.25; __snd.player.pitch = 0.0; }); await p.waitForTimeout(2500);   // turn round: the parked sleigh
  await p.screenshot({ path: `${OUT}/op2_parked.png` }); console.log('errors', errs); await b.close();
})();
