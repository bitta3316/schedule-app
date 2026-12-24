// テスト：やることをタップで直す（名前・しめきり）・Escape でやめる・削除して取り消す
// 実行方法：npm test（すべて）／ node tests/todo_edit.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-22T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL); await p.evaluate(()=>{ TOAST_MS = 600000; }); await p.clock.runFor(1000); await p.evaluate(()=>setTab('habit'));
  for (const t of ['レポート 12/30','本を返す']) { await p.fill('#todoIn',t); await p.press('#todoIn','Enter'); }
  const list=()=>p.$$eval('#todoList li .n',a=>a.map(x=>x.innerText.replace(/\s+/g,' ')).join(' | '));
  await p.click('[data-tedit] >> nth=0'); console.log('input:', await p.inputValue('#tEditIn'));
  await p.fill('#tEditIn','レポート提出 12/23まで'); await p.press('#tEditIn','Enter'); console.log('saved:', await list());
  await p.click('[data-tedit] >> nth=0'); await p.fill('#tEditIn','レポート提出'); await p.click('[data-tsave]'); console.log('no due:', await list());
  await p.click('[data-tedit] >> nth=1'); await p.fill('#tEditIn','変えない'); await p.press('#tEditIn','Escape'); console.log('esc:', await list());
  const xp=await p.evaluate(()=>game.xp);
  await p.click('[data-tedit] >> nth=0'); await p.click('[data-tdel]'); console.log('del:', await list(), 'xp same:', xp===await p.evaluate(()=>game.xp));
  await p.click('#toastBtn'); console.log('undo:', await list());
  console.log('errors', errs); await b.close();
})();
