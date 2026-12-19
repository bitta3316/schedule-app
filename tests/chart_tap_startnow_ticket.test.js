// テスト：chart_tap_startnow_ticket
// 実行方法：npm test（すべて）／ node tests/chart_tap_startnow_ticket.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-17T10:04:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('数学','09:00','10:03'); await add('英語','10:30','11:00'); await add('読書','08:00','08:20');
  // 今から始める：読書(20分) → 10:03〜10:23
  console.log('chips:', (await p.$$eval('[data-now]', a=>a.map(x=>x.textContent))).join(','));
  await p.click('[data-now="読書"]'); console.log('start now:', await p.textContent('#toastText'));
  // 円グラフ：15時の位置（右下 135度）をタップ
  await p.$eval('#chart', el=>el.scrollIntoView({block:'center'})); // 画面に入れてから座標を測る
  const box = await p.$eval('#chart', el=>{const r=el.getBoundingClientRect(); return {x:r.left,y:r.top,w:r.width};});
  const k = box.w/228, ang = 15*60/1440*2*Math.PI - Math.PI/2, R = 80;
  await p.mouse.click(box.x + (14+100+R*Math.cos(ang))*k, box.y + (14+100+R*Math.sin(ang))*k);
  console.log('chart tap:', await p.isVisible('#dlg'), await p.inputValue('#start'), await p.inputValue('#end')); await p.click('#cancel');
  // 中心（輪の外）は反応しない
  await p.mouse.click(box.x + 114*k, box.y + 114*k); console.log('center tap opens:', await p.isVisible('#dlg'));
  // おやすみ券：16日は達成、17日は未達、券1枚 → 18日に開くと守られる
  await p.evaluate(()=>{ game.good=['2026-12-15','2026-12-16']; game.tickets=1; saveGame(); });
  await p.clock.setSystemTime(new Date('2026-12-18T09:00:00')); await p.reload(); await p.waitForTimeout(1500);
  console.log('ticket:', await p.textContent('#toastText'), '|', await p.textContent('#streak'));
  console.log('errors', errs); await b.close();
})();
