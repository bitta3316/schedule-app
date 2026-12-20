// テスト：週の始まり（月曜／日曜）の切り替え（この週の予定・カテゴリの週・カレンダー）
// 実行方法：npm test（すべて）／ node tests/week_start.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T08:00:00')}); // 日曜
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const st=()=>p.evaluate(()=>[document.querySelector('.wkrow[data-wk]').dataset.wk, weekStart(), $("weekRange").textContent, document.querySelector('#cal button').dataset.cal].join(' / '));
  console.log('mon start:', await st());
  await p.click('#menuBtn'); console.log('btn:', await p.textContent('#setWs')); await p.click('#setWs'); console.log('btn:', await p.textContent('#setWs')); await p.keyboard.press('Escape');
  console.log('sun start:', await st());
  console.log('errors', errs); await b.close();
})();
