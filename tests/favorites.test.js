// テスト：よく使う予定のチップ（回数順・タップで名前/色/長さ・編集では出ない）
// 実行方法：npm test（すべて）／ node tests/favorites.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-19T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.click('#fab'); console.log('first hidden:', await p.isHidden('#favs')); await p.keyboard.press('Escape');
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('英語','09:00','09:30'); await add('数学','10:00','11:30'); await add('数学','12:00','13:30');
  await p.click('#fab');
  console.log('chips:', (await p.$$eval('#favs button', a=>a.map(x=>x.textContent))).join(','));
  await p.click('[data-fav="数学"]');
  console.log('filled:', await p.inputValue('#title'), await p.inputValue('#start'), await p.inputValue('#end'));
  await p.click('.save');
  await p.click('.ti:has-text("英語")'); console.log('edit hidden:', await p.isHidden('#favs'));
  console.log('errors', errs); await b.close();
})();
