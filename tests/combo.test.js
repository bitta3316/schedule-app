// テスト：コンボ（時間内の完了が続くとボーナス・遅れると途切れる・外すと戻る）
// 実行方法：npm test（すべて）／ node tests/combo.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-19T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('A','08:00','08:30'); await add('B','08:30','09:00'); await add('C','09:00','09:30'); await add('D','09:30','10:00');
  const chk=async t=>{await p.locator('#list li[data-li]',{hasText:t}).locator('[data-chk]').click();};
  const at=async hm=>{await p.clock.setSystemTime(new Date('2026-12-19T'+hm+':00')); await p.evaluate(()=>refresh());};
  await at('08:30'); await chk('A');
  await at('09:00'); await chk('B'); console.log('combo2:', await p.textContent('.float:last-of-type'));
  await at('09:30'); await chk('C'); console.log('combo3:', await p.$$eval('.float',a=>a.map(x=>x.textContent).join('|')));
  console.log('xp:', await p.evaluate(()=>items.map(x=>x.xp).join(',')));
  await chk('C'); console.log('after uncheck xp:', await p.evaluate(()=>game.xp));
  await at('10:30'); await chk('D'); console.log('late D xp:', await p.evaluate(()=>items.find(x=>x.title==='D').xp), 'max', await p.evaluate(()=>game.maxCombo));
  console.log('errors', errs); await b.close();
})();
