// テスト：pomodoro
// 実行方法：npm test（すべて）／ node tests/pomodoro.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-16T20:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.click('#tmOpen'); await p.click('#tmPomo'); await p.click('[data-tm="5"]'); await p.click('#tmGo');
  await p.clock.runFor(5*60000+500); console.log('pomo1:', await p.textContent('#tmInfo'), await p.textContent('#tmLeft'));
  await p.clock.runFor(5*60000+500); console.log('pomo2:', await p.textContent('#tmInfo'), await p.textContent('#tmLeft'));
  console.log('timers:', await p.evaluate(()=>game.timers), 'errors', errs); await b.close();
})();
