// Clue notes test. Needs preview server: PORT=5191 node detail_loop/clue_notes_test.cjs [shotdir]
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const PORT = process.env.PORT || 5191, SH = process.argv[2] || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:${PORT}/?debug&noopening&nolock&q=medium`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 300000 });
  let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
  await p.evaluate(() => __snd.start({ noOpening: true })); await p.waitForFunction(() => __snd.G.state === 'play', null, { timeout: 60000 });
  await p.evaluate(() => __snd.inside()); await p.waitForFunction(() => __snd.G.state === 'play' && __snd.G.phase === 'inside', null, { timeout: 60000 });
  const st = () => p.evaluate(() => __snd.G.state);
  const closeLetters = async () => { for (let i = 0; i < 3; i++) { if ((await st()) === 'letter') await p.click('#btnLetter'); } };
  // 2: readClue(1) opens the picker
  await p.evaluate(() => __snd.readClue(1)); await closeLetters();
  ok(await st() === 'note', 'picker opens after the letter closes');
  await p.screenshot({ path: SH + '/note_picker.png' });
  await p.keyboard.press('2');
  ok(await p.evaluate(() => __snd.G.notes[1]) === 1, 'key 2 -> notes[1]===1');
  ok(await st() === 'play', 'back to play');
  await p.keyboard.press('Tab'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.querySelector('#ledgerLines li.q .rd').textContent.includes('本当にあの子')), 'ledger row shows the ? reading');
  await p.keyboard.press('Tab');
  // 3: later keeps it blank; click row opens
  await p.evaluate(() => __snd.readClue(2)); await closeLetters(); await p.keyboard.press('3');
  ok(await p.evaluate(() => __snd.G.notes[2]) === undefined && await st() === 'play', 'later leaves it unwritten');
  await p.keyboard.press('Tab'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => /未記入/.test(document.querySelector('#ledgerLines li.open').textContent)), 'blank row shows 未記入');
  await p.click('#ledgerLines li.open'); ok(await st() === 'note', 'clicking blank row opens picker');
  await p.click('#noteReads button[data-k="0"]'); ok(await p.evaluate(() => __snd.G.notes[2]) === 0 && await st() === 'ledger', 'wrote from ledger, back in ledger');
  await p.click('#ledgerLines li.found.q'); ok(await st() === 'note', 'written row reopens'); await p.keyboard.press('3'); await p.keyboard.press('Tab');
  // vase hint: clue 1 bad, 2/6 not found
  await p.evaluate(() => { __snd.reset(false); }); 
  await p.evaluate(() => { __snd.G.said = {}; }); 
  await p.evaluate(() => __snd.readClue(1)); await closeLetters(); await p.keyboard.press('1');
  ok(await p.evaluate(() => __snd.G.said.vaseHint === true), 'vaseHint fires for bad reading of 1');
  // 5: all correct
  await p.evaluate(() => { __snd.reset(false); });
  for (let i = 1; i <= 8; i++) {
    await p.evaluate((i) => __snd.readClue(i), i);
    for (let j = 0; j < 6; j++) { const s = await st(); if (s === 'letter') await p.click('#btnLetter'); else if (s === 'note') { const id = await p.evaluate(() => __snd.G.noteId); const k = await p.evaluate((id) => __snd.CLUES[id].reads.findIndex(r => r.ok), id); await p.keyboard.press(String(k + 1)); break; } await p.waitForTimeout(40); }
  }
  ok(await p.evaluate(() => Object.keys(__snd.G.notes).length) === 8, 'all 8 written');
  await p.keyboard.press('Tab'); await p.waitForTimeout(200); await p.screenshot({ path: SH + '/ledger_written.png' }); await p.keyboard.press('Tab');
  // checkpoint keeps, full wipes
  await p.evaluate(() => { __snd.G.checkpoint = { x: 2, z: 3, yaw: 0, y: 0 }; __snd.reset(true); }); ok(await p.evaluate(() => Object.keys(__snd.G.notes).length) === 8, 'checkpoint restart keeps notes');
  await p.evaluate(() => __snd.reset(false)); ok(await p.evaluate(() => Object.keys(__snd.G.notes).length) === 0, 'full restart wipes notes');
  // 4: locked after gift
  await p.evaluate(() => { __snd.readClue(3); }); await closeLetters(); await p.keyboard.press('3');
  await p.evaluate(() => { __snd.G.verdict = 'good'; __snd.chooseGift('rag'); });
  await p.evaluate(() => { __snd.G.notes[3] = undefined; delete __snd.G.notes[3]; __snd.readClue(3); }); await closeLetters();
  ok(await st() === 'play', 'no picker after gift');
  await p.keyboard.press('Tab'); await p.waitForTimeout(150); ok(await p.evaluate(() => !document.querySelector('#ledgerLines li.edit')), 'no editable rows after gift'); await p.keyboard.press('Tab');
  // 5: score sheet
  const sc = (notes) => p.evaluate((n) => { __snd.G.notes = n; __snd.G.ledger = [1,2,3,4,5,6,7,8]; __snd.G.gift = 'rag'; __snd.endingCard(2); const t = document.querySelector('.scorepaper'); return { rows: t.querySelector('.row2').textContent, mentor: t.querySelector('.mentor').textContent }; }, notes);
  const all = { 1: 1, 2: 0, 3: 0, 4: 1, 5: 1, 6: 0, 7: 0, 8: 0 };
  let r = await sc(all); ok(/読み解き8 \/ 8/.test(r.rows) && /全部読めてた/.test(r.mentor), 'score 8: ' + r.mentor);
  r = await sc({ 1: 1, 2: 0, 3: 0, 4: 1, 5: 1 }); ok(/読み解き5 \/ 8/.test(r.rows) && /悪くない/.test(r.mentor), 'score 5');
  r = await sc({ 1: 1, 2: 0 }); ok(/読み解き2 \/ 8/.test(r.rows) && /見たままを/.test(r.mentor), 'score 2');
  r = await sc({ 1: 0 }); ok(/読み解き0 \/ 8/.test(r.rows) && /ちゃんと読んだか/.test(r.mentor), 'score 0');
  await b.close(); console.log('errors:', errs.length, errs.slice(0, 3)); process.exit(fails ? 1 : 0);
})();
