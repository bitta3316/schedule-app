// テスト：しめきりが今日・過ぎたやることを、お知らせがオンなら朝7時以降に1日1回だけ知らせる
// 実行方法：npm test（すべて）／ node tests/due_alert.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-21T06:50:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ settings.alerts=true; settings.sound=false; window.cnt=0; const t=toast; window.toast=(m,...a)=>{ if(/しめきり/.test(m)) cnt++; t(m,...a); };
    todos.push({id:1,title:'レポート',due:today},{id:2,title:'本を返す',due:shift(today,-2)},{id:3,title:'年賀状',due:shift(today,5)}); });
  await p.clock.runFor(5*60000); console.log('6:55:', await p.evaluate(()=>cnt));
  await p.clock.runFor(10*60000); console.log('7:05:', await p.evaluate(()=>cnt), await p.textContent('#toastText'));
  await p.clock.runFor(60*60000); console.log('8:05 once:', await p.evaluate(()=>cnt));
  console.log('errors', errs); await b.close();
})();
