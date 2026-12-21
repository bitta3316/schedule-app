// テスト：しめきりが明日までのやること（過ぎたものも）を「今の予定」の欄に出す・タップで時間を決めるシートが開く
// 実行方法：npm test（すべて）／ node tests/todo_due_now.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-21T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ items=[{id:1,title:'朝ごはん',start:420,end:450,color:'#2f6fec',note:'',done:true}]; render(); setTab('habit'); });
  for (const t of ['レポート 12/22まで','年賀状 1/3','忘れてた 12/20']) { await p.fill('#todoIn',t); await p.press('#todoIn','Enter'); }
  await p.evaluate(()=>setTab('plan'));
  console.log('chips:', await p.$$eval('#nowBox [data-td]',a=>a.map(x=>x.innerText.replace(/\s+/g,' ')).join(' | ')));
  await p.click('#nowBox [data-td] >> nth=1');
  console.log('sheet:', await p.$eval('#dlg',d=>d.open), await p.inputValue('#title'), await p.inputValue('#start'));
  console.log('errors', errs); await b.close();
})();
