// screenshot of the opening at time t (default 12.0 lane: the frame where the express used to blink off at the kink). node train_shot.cjs out.png [t] [tut]
const L = require('./op2_lib.cjs');
(async () => {
  const { b, p, errs } = await L.open('medium', process.argv[4] === 'tut' ? '&tutorial' : '&notutorial');
  await p.evaluate(() => __snd.start()); await p.waitForFunction(() => __snd.opening.active, null, { timeout: 60000 });
  await p.evaluate(t => { __snd.opening.paused = true; __snd.opening.t = t; }, +(process.argv[3] || 12));
  await p.waitForTimeout(1500);
  const v = await p.evaluate(() => __snd.scene.getObjectByName('csTrain2').visible); console.log('csTrain2.visible', v);
  await p.screenshot({ path: process.argv[2] }); console.log('errors', errs); await b.close();
})();
