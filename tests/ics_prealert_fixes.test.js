// テスト：ics_prealert_fixes
// 実行方法：npm test（すべて）／ node tests/ics_prealert_fixes.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1, acceptDownloads:true});
  await ctx.addInitScript(()=>addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='main[data-tab] section:not([hidden]){display:block!important}';document.head.append(s)}));
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-18T08:50:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ delete navigator.canShare; });
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('数学, 復習; A','09:00','10:00'); await add('夜','23:00','00:00');
  // 事前のお知らせ 5分前
  await p.click('#menuBtn'); await p.click('[data-pre="5"]'); await p.click('#menuClose');
  await p.clock.runFor(4*60000); console.log('8:54:', JSON.stringify(await p.textContent('#toastText'))); await p.clock.runFor(60000); console.log('pre alert:', await p.textContent('#toastText'));
  // ics
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#icsBtn')]);
  const txt = require('fs').readFileSync(await dl.path(),'utf8');
  console.log('ics name:', dl.suggestedFilename()); console.log(JSON.stringify(txt.split('\r\n').filter(l=>/^(SUMMARY|DTSTART|DTEND|TRIGGER)/.test(l))));
  // XP 再計算：数学を完了(60分→12*1.5=18)、3時間に延長 → 36*1.5=54
  await p.click('[data-chk]'); const x1 = await p.evaluate(()=>game.xp);
  await p.click('.ti:has-text("数学")'); await p.fill('#end','12:00'); await p.click('.save'); const x2 = await p.evaluate(()=>game.xp);
  console.log('xp:', x1, '->', x2);
  // 前日コピー：翌日
  await p.click('#next'); await p.click('[data-copy]'); console.log('copied fields:', await p.evaluate(()=>JSON.stringify(Object.keys(items[0]).sort())));
  // Enter で再読み込みされない
  await p.click('#menuBtn'); await p.fill('#tplName','x'); await p.press('#tplName','Enter'); console.log('still open:', await p.isVisible('#menu'), 'url:', p.url().includes('?'));
  console.log('errors', errs); await b.close();
})();
