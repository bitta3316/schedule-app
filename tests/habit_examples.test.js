// テスト：習慣の例チップ（タップで追加・追加後は消える）と、色の横のカテゴリ名
// 実行方法：npm test（すべて）／ node tests/habit_examples.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-19T09:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.click('#tabs button:nth-child(2)'); await p.click('[data-hex="ストレッチ"]');
  console.log('habits:', await p.evaluate(()=>habits.map(h=>h.title).join(',')), 'chips left:', await p.locator('[data-hex]').count());
  await p.click('#tabs button:nth-child(1)'); await p.click('#fab');
  await p.click('#colors button:has-text("運動")'); console.log(await p.textContent('#catName'));
  console.log('errors', errs); await b.close();
})();
