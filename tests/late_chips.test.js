// テスト：チェック忘れのチップ（終わった未完了の予定だけ・タップで完了）
// 実行方法：npm test（すべて）／ node tests/late_chips.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-19T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('数学','09:00','10:00'); await add('英語','10:00','11:00'); await add('夕食','19:00','20:00');
  await p.clock.setSystemTime(new Date('2026-12-19T12:00:00')); await p.evaluate(()=>refresh());
  console.log('chips:', (await p.$$eval('#lateChips button', a=>a.map(x=>x.textContent))).join(','));
  await p.click('[data-late]:has-text("英語")');
  console.log('after:', (await p.$$eval('#lateChips button', a=>a.map(x=>x.textContent))).join(','), await p.evaluate(()=>JSON.stringify(items.map(x=>[x.title,x.done,x.xp??0,x.doneAt??null]))));
  console.log('errors', errs); await b.close();
})();
