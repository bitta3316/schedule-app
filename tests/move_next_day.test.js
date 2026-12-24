// テスト：次の日に移す（同じ時刻・ふさがっていれば後ろの空き・取り消し）
// 実行方法：npm test（すべて）／ node tests/move_next_day.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL); await p.evaluate(()=>{ TOAST_MS = 600000; }); await p.clock.runFor(1000); // 処理が遅くても「元に戻す」を押す前に消えないように
  await p.evaluate(()=>{ days['2026-12-21']=[{id:1,title:'部活',start:540,end:600,color:PALETTE[3],done:false}]; });
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('数学','09:00','10:00'); await add('英語','11:00','11:30');
  await p.click('.ti:has-text("数学")'); await p.click('#moveBtn'); console.log('toast:', await p.textContent('#toastText'));
  await p.click('.ti:has-text("英語")'); await p.click('#moveBtn'); console.log('toast:', await p.textContent('#toastText'));
  await p.click('#toastBtn');
  console.log('today:', await p.evaluate(()=>items.map(x=>x.title).join(',')), '| tomorrow:', await p.evaluate(()=>days['2026-12-21'].map(x=>x.title+x.start).join(',')));
  console.log('errors', errs); await b.close();
})();
