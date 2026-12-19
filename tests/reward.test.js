// テスト：ごほうびの約束（決める・入力中は消えない・レベル到達で解禁・次のごほうび）
// 実行方法：npm test（すべて）／ node tests/reward.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-19T09:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL); await p.click('#tabs button:nth-child(3)');
  await p.fill('#rwText','ケー'); await p.clock.runFor(16000); console.log('kept:', await p.inputValue('#rwText'));
  await p.fill('#rwText','ケーキ'); await p.click('#rwForm button');
  console.log('shown:', (await p.textContent('#reward')).replace(/\s+/g,' '));
  await p.evaluate(()=>gain(60)); await p.clock.runFor(2500);
  console.log('toast:', await p.textContent('#toastText'), '| next:', (await p.textContent('#reward')).replace(/\s+/g,' ').slice(0,10));
  console.log('errors', errs); await b.close();
})();
