// テスト：categories_goals_mood
// 実行方法：npm test（すべて）／ node tests/categories_goals_mood.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  await ctx.addInitScript(()=>addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='main[data-tab] section:not([hidden]){display:block!important}';document.head.append(s)}));
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-16T20:00:00')}); // 水曜
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  // 目標：勉強 2時間
  await p.click('#menuBtn'); await p.fill('[data-goal="0"]','2'); await p.dispatchEvent('[data-goal="0"]','change');
  await p.fill('[data-cat="3"]','部活'); await p.dispatchEvent('[data-cat="3"]','change'); await p.click('#menuClose');
  const add=async(t,s,e,c)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e); if(c) await p.click(`[data-c="${c}"]`); await p.click('.save');};
  await p.click('#fab'); await p.click('[data-c="#2b9a66"]'); console.log('cat label:', await p.textContent('#catName')); await p.click('#cancel');
  await add('数学','16:00','17:00','#2f6fec'); await add('英語','18:00','19:00','#2f6fec'); await add('部活','15:00','16:00','#2b9a66');
  await (await p.$('[data-chk]')).click(); await p.waitForTimeout(500);
  console.log('cats:', (await p.$$eval('#catStats li', a=>a.map(x=>x.textContent.replace(/\s+/g,' ').trim()))).join(' | '));
  for (const bx of await p.$$('[data-chk]:not(:checked)')) { await (await p.$('[data-chk]:not(:checked)')).click(); await p.waitForTimeout(500); }
  console.log('after:', (await p.$$eval('#catStats li', a=>a.map(x=>x.className+':'+x.textContent.replace(/\s+/g,' ').trim()))).join(' | '));
  console.log('goal reached in game:', await p.evaluate(()=>JSON.stringify(game.goalDone)+' count '+game.goalCount));
  // 満足度
  const xp0 = await p.evaluate(()=>game.xp); await p.click('[data-mood="4"]'); await p.click('[data-mood="5"]');
  console.log('mood:', await p.evaluate(()=>JSON.stringify(moods)), 'xp +', (await p.evaluate(()=>game.xp)) - xp0);
  await p.click('[data-cal="2026-12-16"]'); console.log('cal:', await p.textContent('#calInfo'));
  // ポモドーロ：5分集中→5分休憩→集中
  await p.click('#tmOpen'); await p.click('#tmPomo'); await p.click('[data-tm="5"]'); await p.click('#tmGo');
  await p.clock.runFor(5*60000+500); console.log('pomo1:', await p.textContent('#tmInfo'), await p.textContent('#tmLeft'));
  await p.clock.runFor(5*60000+500); console.log('pomo2:', await p.textContent('#tmInfo'), await p.textContent('#tmLeft'));
  console.log('errors', errs); await b.close();
})();
