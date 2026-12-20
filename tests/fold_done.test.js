// テスト：完了した予定をたたむ／表示する（設定は保存される）
// 実行方法：npm test（すべて）／ node tests/fold_done.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T12:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('数学','09:00','10:00'); await add('英語','10:00','11:00'); await add('国語','13:00','14:00');
  await p.locator('[data-chk]').nth(0).click(); await p.locator('[data-chk]').nth(1).click();
  const titles=()=>p.$$eval('#list li[data-li] .ti', a=>a.map(x=>x.textContent).join(','));
  await p.click('[data-fold]'); console.log('folded:', await titles(), '|', await p.textContent('[data-fold]'));
  await p.reload(); console.log('after reload:', await titles());
  await p.click('[data-fold]'); console.log('shown:', await titles());
  console.log('errors', errs); await b.close();
})();
