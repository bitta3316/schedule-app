// テスト：この日のカテゴリの割合（横棒と上位の名前）
// 実行方法：npm test（すべて）／ node tests/cat_bar.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  console.log('empty:', JSON.stringify(await p.textContent('#catBar')));
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('睡眠','00:00','06:00'); await add('数学','09:00','12:00'); await add('昼ごはん','12:00','13:00');
  console.log('legend:', await p.textContent('.clg'), '| bars:', await p.locator('.cbar i').count());
  console.log('errors', errs); await b.close();
})();
