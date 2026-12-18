// テスト：tabs_calendar_shift
// 実行方法：npm test（すべて）／ node tests/tabs_calendar_shift.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-16T09:30:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  for (const d of ['16','17','18']) {
    await p.clock.setSystemTime(new Date(`2026-12-${d}T09:30:00`)); await p.reload();
    await add('a','08:00','09:00'); await add('b','10:00','11:00');
    await p.click('[data-chk]'); if (d!=='17') { await p.waitForTimeout(450); await (await p.$('[data-chk]:not(:checked)')).click(); }
    await p.waitForTimeout(500);
  }
  // 前倒し：b(10:00) を -10 → 9:50、さらに -60 相当は前の予定で止まる
  await p.click('.ti:text-is("b")'); await p.click('[data-sh="-10"]'); console.log('earlier:', await p.textContent('#toastText'), await p.$$eval('#list .tm', a=>a.map(x=>x.textContent).join(',')));
  for (let i=0;i<6;i++) { if (!(await p.isVisible('#dlg'))) await p.click('.ti:text-is("b")'); await p.click('[data-sh="-10"]'); } console.log('blocked:', await p.textContent('#msg')); await p.click('#cancel');
  // タブ
  await p.click('[data-t="grow"]'); console.log('fab hidden:', await p.isHidden('#fab'), 'cal cells:', await p.$$eval('#cal [data-cal]', a=>a.length), 'colored:', await p.$$eval('#cal [data-cal].l4, #cal [data-cal].l2', a=>a.map(x=>x.className.trim()).join('|')));
  console.log('stats:', await p.textContent('#stDays'), await p.textContent('#stRate'), await p.textContent('#stBest'));
  await p.click('[data-cal="2026-12-17"]'); console.log('info:', await p.textContent('#calInfo'));
  
  await p.click('[data-t="habit"]'); console.log('habit visible:', await p.isVisible('#habitForm'), 'chart hidden:', await p.isHidden('#chart'));
  console.log('errors', errs); await b.close();
})();
