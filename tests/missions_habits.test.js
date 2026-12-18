// テスト：missions_habits
// 実行方法：npm test（すべて）／ node tests/missions_habits.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  await ctx.addInitScript(()=>addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='main[data-tab] section:not([hidden]){display:block!important}';document.head.append(s)})); const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-18T09:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const mis=async()=> (await p.$$eval('#missions li', a=>a.map(x=>(x.className.includes('ok')?'✓':'○')+x.querySelector('.n').textContent+' '+x.querySelector('.r').textContent))).join(' / ');
  // 習慣を先に追加 → 翌日のミッションから対象（今日は決定済み）
  console.log('before:', await mis());
  await p.fill('#habitIn','ストレッチ'); await p.click('#habitForm button');
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  for (const [t,s,e] of [['a','08:00','08:30'],['b','08:30','09:05'],['c','09:05','09:30'],['d','13:00','14:00'],['e','14:00','15:00']]) await add(t,s,e);
  for (let i=0;i<3;i++){ await (await p.$('#list [data-chk]:not(:checked)')).click(); await p.waitForTimeout(100); }
  await p.click('[data-h]'); 
  await p.fill('#todoIn','x'); await p.click('#todoForm button'); await p.click('[data-tdone]');
  await p.fill('#note','メモ');
  await p.click('#tmOpen'); await p.click('[data-tm="5"]'); await p.click('#tmGo'); await p.clock.runFor(5*60000+1000); await p.click('#tmClose');
  await (await p.$('#list [data-chk]:not(:checked)')).click(); await p.waitForTimeout(100);
  console.log('after :', await mis());
  console.log('habit:', await p.textContent('#habitList li .r'), await p.textContent('#habitCount'), '|', await p.textContent('#xpText'));
  // 翌日：ミッションが変わる、習慣は未チェック、連続は1日
  await p.clock.setSystemTime(new Date('2026-12-19T09:00:00')); await p.reload();
  console.log('next day:', await mis(), '|', await p.textContent('#habitList li .r'), await p.isChecked('[data-h]'));
  // 削除は2回押し
  await p.click('[data-hdel]'); console.log('1st tap:', await p.textContent('[data-hdel]')); await p.click('[data-hdel]'); console.log('habits left:', await p.$$eval('[data-h]', a=>a.length));
  console.log('errors', errs);
  await p.fill('#habitIn','水を飲む'); await p.click('#habitForm button'); await p.evaluate(()=>scrollTo(0,0)); await p.waitForTimeout(300); 
  await b.close();
})();
