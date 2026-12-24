// テスト：やることを今日の空き時間に全部入れる（空きを避ける・色の推測・取り消しでやることも戻る）
// 実行方法：npm test（すべて）／ node tests/todo_auto.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T09:02:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL); await p.evaluate(()=>{ TOAST_MS = 600000; }); await p.clock.runFor(1000); // 処理が遅くても「元に戻す」を押す前に消えないように
  await p.click('#fab'); await p.fill('#title','数学'); await p.fill('#start','09:30'); await p.fill('#end','10:00'); await p.click('.save');
  await p.click('#tabs button:nth-child(2)');
  for (const t of ['英語の宿題','部屋の掃除','ランニング']) { await p.fill('#todoIn', t); await p.press('#todoIn','Enter'); }
  await p.click('#todoAuto'); console.log('toast:', await p.textContent('#toastText'));
  console.log('items:', await p.evaluate(()=>items.map(x=>x.title+toHHMM(x.start)+'-'+toHHMM(x.end)+':'+settings.cats[catOf(x)]).join(' ')), '| todos:', await p.evaluate(()=>todos.length));
  await p.click('#toastBtn'); console.log('undo:', await p.evaluate(()=>items.length+' items, '+todos.length+' todos'));
  // すき間を使い切る：30分のすき間と60分のすき間に、60分→25分の順で入れる
  await p.evaluate(()=>{ items.length=0; items.push({id:1,title:'A',start:600,end:630,color:PALETTE[7],done:false},{id:2,title:'B',start:660,end:720,color:PALETTE[7],done:false},{id:3,title:'C',start:780,end:1440,color:PALETTE[7],done:false});
    todos=[{id:7,title:'長いこと'},{id:8,title:'短いこと'}]; window.pastTitles=()=>({'長いこと':{len:60,color:PALETTE[7]},'短いこと':{len:25,color:PALETTE[7]}}); render(); autoTodos(); });
  console.log('fit:', await p.evaluate(()=>items.filter(x=>x.title.endsWith('こと')).map(x=>x.title+toHHMM(x.start)).join(' ')), '| left:', await p.evaluate(()=>todos.length));
  console.log('errors', errs); await b.close();
})();
