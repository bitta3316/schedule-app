// テスト：やることに「○分・○時間・○時間○分」でかかる時間を書ける（しめきりと順番自由）・空き時間に入れるときその長さを使う・直すときに戻る
// 実行方法：npm test（すべて）／ node tests/todo_len.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-23T09:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  console.log(await p.evaluate(()=>['レポート 60分 12/25まで','英単語 12/24 15分','大掃除 1時間30分','部屋 片付け','3分','x 2時間'].map(t=>JSON.stringify(parseTodo(t))).join(' ')));
  await p.evaluate(()=>setTab('habit'));
  for (const t of ['レポート 60分 12/25まで','大掃除 1時間30分','ゴミ出し']) { await p.fill('#todoIn',t); await p.press('#todoIn','Enter'); }
  console.log('list:', await p.$$eval('#todoList .tname',a=>a.map(x=>x.innerText.replace(/\s+/g,' ')).join(' | ')));
  console.log('count:', await p.textContent('#todoCount'));
  await p.click('[data-tedit] >> nth=0'); console.log('edit text:', await p.inputValue('#tEditIn')); await p.press('#tEditIn','Escape');
  await p.click('[data-plan] >> nth=1'); console.log('plan sheet:', await p.inputValue('#title'), await p.inputValue('#start'), await p.inputValue('#end')); await p.keyboard.press('Escape');
  await p.click('#todoAuto');
  console.log('placed:', await p.evaluate(()=>items.map(x=>`${x.title} ${toHHMM(x.start)}-${toHHMM(x.end)}`).join(' | ')));
  console.log('errors', errs); await b.close();
})();
