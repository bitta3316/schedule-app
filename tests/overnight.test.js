// テスト：日をまたぐ予定（23:00〜7:00）を2日に分けて入れる・重なり・取り消し
// 実行方法：npm test（すべて）／ node tests/overnight.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T20:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL); await p.evaluate(()=>{ TOAST_MS = 600000; }); await p.clock.runFor(1000); // 処理が遅くても「元に戻す」を押す前に消えないように
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('睡眠','23:00','07:00'); console.log('toast:', await p.textContent('#toastText'));
  const st=k=>p.evaluate(k=>JSON.stringify((k?days[k]:items).map(x=>[x.title,x.start,x.end,x.color===PALETTE[8]])),k);
  console.log('today:', await st(), '| tomorrow:', await st('2026-12-21'));
  await p.click('#toastBtn'); console.log('undo:', await st(), await p.evaluate(()=>days['2026-12-21']||null));
  await p.evaluate(()=>{ days['2026-12-21']=[{id:5,title:'朝練',start:360,end:420,color:PALETTE[3],done:false}]; });
  await add('睡眠','23:00','07:00'); console.log('msg:', await p.textContent('#msg'));
  console.log('errors', errs); await b.close();
})();
