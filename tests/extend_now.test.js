// テスト：今の予定をのばす（すき間で止まる・押し出し・24時超え・取り消し）
// 実行方法：npm test（すべて）／ node tests/extend_now.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T09:30:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL); await p.evaluate(()=>{ TOAST_MS = 600000; }); await p.clock.runFor(1000); // 開いて0.8秒後のログインボーナスのお知らせを先に出し終える（あとから出ると「元に戻す」が消えるため） // 処理が遅くても「元に戻す」を押す前に消えないように
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('数学','09:00','10:00'); await add('英語','10:00','10:30'); await add('国語','10:40','11:00'); await add('理科','12:00','12:30');
  const st=()=>p.evaluate(()=>items.map(x=>x.title+toHHMM(x.start)+'-'+toHHMM(x.end)).join(' '));
  await p.click('[data-ext="5"]'); console.log('+5:', await st());
  await p.click('[data-ext="15"]'); console.log('+15:', await p.textContent('#toastText'), '|', await st());
  await p.click('#toastBtn'); console.log('undo:', await st());
  console.log('errors', errs); await b.close();
})();
