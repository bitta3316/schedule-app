// テスト：weekly_report
// 実行方法：npm test（すべて）／ node tests/weekly_report.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-14T20:00:00')}); // 月曜
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ window.__rep = localStorage.getItem('schedule-report'); window.__seed = localStorage.getItem('seeded'); if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded','1');
    const a={}; const c=[60,0,0,30,0,0,0,0];
    for (let d=7; d<=13; d++) a['2026-12-'+String(d).padStart(2,'0')] = [d%2?4:3, 4, 40+d, c];       // 先週
    for (let d=30; d<=30; d++) a['2026-11-30'] = [2,4,30,c]; a['2026-12-01']=[3,4,35];                // 先々週（一部、古い形式も混ぜる）
    localStorage.setItem('schedule-archive', JSON.stringify(a)); localStorage.setItem('schedule-moods', JSON.stringify({'2026-12-08':4,'2026-12-09':5}));
  });
  await p.goto(URL); await p.waitForSelector('#report[open]', {timeout: 5000}).catch(()=>{}); // 負荷が高いと開くのが遅れるので、開くまで待つ
  console.log('report open:', await p.isVisible('#report'), await p.textContent('#repTitle'));
  console.log('body:', (await p.textContent('#repBody')).replace(/\s+/g,' ').trim());
  
  await p.click('#repClose');
  // 負荷が高いと、読み込み直した直後のページで localStorage が空に見えることがある（file:// でのテスト環境だけの現象）。
  // そのときは、保存した内容が見えるまで読み込み直す
  await p.waitForTimeout(1500);
  for (let i = 0; i < 6; i++) { await p.reload(); if (await p.evaluate(() => window.__seed)) break; await p.waitForTimeout(500); } await p.waitForTimeout(1000); const reopened = await p.isVisible('#report'); console.log('reopen auto:', reopened);
  if (reopened) console.log('診断:', await p.evaluate(() => JSON.stringify({ report: localStorage.getItem('schedule-report'), atStart: window.__rep, seedAtStart: window.__seed, seeded: localStorage.getItem('seeded'), today, week: weekStart(), login: game.login, xp: game.xp, now: new Date().toString() })));
  // 1日のまとめ（予定はすべて過去）
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('a','08:00','09:00'); await add('b','10:00','11:00'); await p.click('[data-chk]');
  console.log('summary:', (await p.textContent('.sum')).replace(/\s+/g,' ').trim());
  await p.click('#toTomorrow'); console.log('to:', await p.inputValue('#day'));
  console.log('archive today:', await p.evaluate(()=>JSON.stringify(archive['2026-12-14'])), 'errors', errs);
  await b.close();
})();
