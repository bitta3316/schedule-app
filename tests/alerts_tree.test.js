// テスト：alerts_tree
// 実行方法：npm test（すべて）／ node tests/alerts_tree.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:2});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-18T08:58:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('朝','08:00','08:30'); await add('数学','09:00','10:00'); await add('英語','10:00','11:00');
  await p.click('[data-chk]'); 
  await p.clock.runFor(3*60000); console.log('alert:', await p.textContent('#toastText'));
  await p.click('#menuBtn'); await p.click('#setAlert'); console.log('alert setting:', await p.textContent('#setAlert')); await p.click('#menuClose');
  await p.clock.runFor(60*60000); console.log('after off:', await p.textContent('#toastText'));
  console.log('tree:', await p.textContent('#treeText'), (await p.$$('#tree ellipse')).length, '| week xp:', (await p.$$eval('#week .xp', a=>a.map(x=>x.textContent).filter(Boolean))).join(','));
  console.log('errors', errs);
  await p.evaluate(()=>scrollTo(0,0)); 
  await b.close();
})();
