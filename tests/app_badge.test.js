// テスト：アイコンのバッジ（残りの予定の数・全部終わったら消す）
// 実行方法：npm test（すべて）／ node tests/app_badge.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  await ctx.addInitScript(()=>{ window.badgeLog=[]; navigator.setAppBadge=n=>{badgeLog.push(n);return Promise.resolve();}; navigator.clearAppBadge=()=>{badgeLog.push(0);return Promise.resolve();}; });
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('数学','09:00','10:00'); await add('英語','11:00','11:30');
  const last=()=>p.evaluate(()=>badgeLog[badgeLog.length-1]);
  console.log('two:', await last());
  await p.locator('[data-chk]').first().click(); console.log('one:', await last());
  await p.locator('[data-chk]').nth(1).click(); console.log('zero:', await last());
  console.log('errors', errs); await b.close();
})();
