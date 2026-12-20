// テスト：アプリ独自の時刻ピッカー（時・分・±1分・決定、手入力の「930」などを直す）
// 実行方法：npm test（すべて）／ node tests/time_picker.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['Galaxy S9+'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.click('#fab'); await p.fill('#title','数学'); await p.click('#start');
  await p.click('[data-pkh="9"]'); await p.click('[data-pkm="55"]'); await p.click('[data-pkd="1"]'); await p.click('[data-pkclose]');
  console.log('start:', await p.inputValue('#start'), 'picker hidden:', await p.isHidden('#tp'));
  await p.fill('#end', '1030'); await p.click('.save');
  console.log('saved:', await p.evaluate(()=>JSON.stringify(items.map(x=>[x.title,x.start,x.end]))));
  await p.click('#fab'); await p.fill('#title','英語'); await p.fill('#start','あ'); await p.fill('#end','11:00'); await p.click('.save');
  console.log('msg:', await p.textContent('#msg'));
  console.log('errors', errs); await b.close();
})();
