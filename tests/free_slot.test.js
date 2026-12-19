// テスト：重なったときに空いている時刻を提案し、ボタンで入れる
// 実行方法：npm test（すべて）／ node tests/free_slot.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-19T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('数学','09:00','10:00'); await add('英語','10:00','10:30'); await add('国語','11:00','12:00');
  await add('理科','09:30','10:30'); console.log('msg:', await p.textContent('#msg'));
  await p.click('#toFree'); console.log('open:', await p.evaluate(()=>$("dlg").open), await p.evaluate(()=>JSON.stringify(items.filter(x=>x.title==='理科').map(x=>[x.start,x.end]))));
  console.log('errors', errs); await b.close();
})();
