// テスト：やることの終わりの「M/D」「M/Dまで」をしめきりとして読む・近い順に並ぶ・年またぎ・日数の表示
// 実行方法：npm test（すべて）／ node tests/todo_due.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-21T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL); await p.evaluate(()=>setTab('habit'));
  for (const t of ['しめきりなし','レポート 12/25まで','年賀状 1/3','本を返す 12/22','忘れてた 12/19','12/30'])
    { await p.fill('#todoIn',t); await p.press('#todoIn','Enter'); }
  console.log(await p.$$eval('#todoList li .n',a=>a.map(x=>x.innerText.replace(/\s+/g,' ')).join(' | ')));
  console.log(await p.evaluate(()=>JSON.stringify(todos.map(t=>t.due||'-'))));
  console.log('red:', await p.$$eval('.due.soon',a=>a.length));
  console.log('errors', errs); await b.close();
})();
