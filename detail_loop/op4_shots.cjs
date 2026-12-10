// opening v4: screenshots of chosen opening times: node op4_shots.cjs OUTDIR name:t [name:t ...]   (PORT env; TUT=1 tutorial pad)
const L = require('./op2_lib.cjs'); const OUT = process.argv[2], list = process.argv.slice(3);
(async () => {
  const { b, p, errs } = await L.open('medium', process.env.TUT === '1' ? '&tutorial' : '&notutorial');
  await p.evaluate(() => __snd.start()); await p.waitForFunction(() => __snd.opening.active, null, { timeout: 60000 });
  for (const it of list) { const [n, t] = it.split(':'); await p.evaluate(t => { __snd.opening.paused = true; __snd.opening.t = t; }, +t); await p.waitForTimeout(1200); const m = await L.meas(p); console.log(n, t, JSON.stringify(m)); await p.screenshot({ path: `${OUT}/op4_${n}.png` }); }
  console.log('errors', errs); await b.close();
})();
