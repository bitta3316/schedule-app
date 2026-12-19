// テスト：名前からカテゴリを推測・あとからチェックしたときは終わりの時刻を記録しない
// 実行方法：npm test（すべて）／ node tests/guess_latecheck.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-19T10:10:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);const c=await p.textContent('#catName');await p.click('.save');return c;};
  console.log(await add('睡眠','00:00','07:00'), await add('朝ごはん','07:00','07:30'), await add('数学','09:00','10:00'), await add('コンビニのバイト','13:00','17:00'), await add('なにか','18:00','18:30'));
  await p.click('#bulkBtn'); await p.fill('#bulkText','20:00-21:00 筋トレ'); await p.click('#bulkAdd');
  console.log('bulk:', await p.evaluate(()=>(items.find(x=>x.title==='筋トレ')||{}).color));
  await p.locator('#list li[data-li]',{hasText:'睡眠'}).locator('[data-chk]').click();
  await p.locator('#list li[data-li]',{hasText:'数学'}).locator('[data-chk]').click();
  console.log('doneAt:', await p.evaluate(()=>JSON.stringify(items.filter(x=>x.done).map(x=>[x.title,x.doneAt??null]))));
  console.log('errors', errs); await b.close();
})();
