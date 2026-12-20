// テスト：今日の予定がもうないとき、明日の最初の予定を出す
// 実行方法：npm test（すべて）／ node tests/tomorrow_preview.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T21:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.click('#fab'); await p.fill('#title','数学'); await p.fill('#start','09:00'); await p.fill('#end','10:00'); await p.click('.save');
  console.log('none:', (await p.textContent('#nowBox')).includes('明日の最初'));
  await p.evaluate(()=>{ days['2026-12-21']=[{id:2,title:'部活',start:480,end:540,color:PALETTE[3],done:false},{id:1,title:'朝練',start:390,end:450,color:PALETTE[3],done:false}]; refresh(); });
  console.log('preview:', (await p.textContent('#nowBox')).match(/明日の最初：[^\n]*?朝練/)?.[0]);
  console.log('errors', errs); await b.close();
})();
