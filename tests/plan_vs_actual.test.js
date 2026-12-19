// テスト：計画と実際（始めた／終わった・ずれの表示・実際に合わせる・見積もりの正確さ）
// 実行方法：npm test（すべて）／ node tests/plan_vs_actual.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  await ctx.addInitScript(()=>addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='main[data-tab] section:not([hidden]){display:block!important}';document.head.append(s)}));
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-19T08:55:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('数学','09:00','10:00'); await add('英語','10:30','11:00'); await add('国語','11:00','11:30'); await add('理科','12:00','12:30');
  // 8:55：次の予定を今から始めた
  await p.click('[data-act="start"]'); console.log('early start:', await p.textContent('#toastText'));
  await p.clock.runFor(15*60000); // 9:10
  console.log('card:', (await p.textContent('#nowBox')).replace(/\s+/g,' ').match(/9:00〜10:00[^次]*/)[0].trim());
  await p.clock.setSystemTime(new Date('2026-12-19T10:12:00')); await p.evaluate(()=>refresh());
  // 10:12 に数学を完了（チェック）→ 実際 8:55〜10:12（終わり +12分）
  await p.click('[data-chk]'); console.log('list:', (await p.textContent('#list li[data-li] .ti')).replace(/\s+/g,' '));
  // 実際の時刻に合わせる → 英語(10:30)と重ならないので直せる
  await p.click('.ti:has-text("数学")'); console.log('fit visible:', await p.isVisible('#fitBtn')); await p.click('#fitBtn');
  console.log('fitted:', await p.textContent('#toastText'));
  // 英語を「終わった」ボタンで（10:31 → 現在の予定）
  await p.clock.setSystemTime(new Date('2026-12-19T10:58:00')); await p.evaluate(()=>refresh());
  await p.click('[data-act="done"]'); console.log('done via button:', await p.evaluate(()=>items.find(x=>x.title==='英語').doneAt));
  await p.clock.setSystemTime(new Date('2026-12-19T11:40:00')); await p.evaluate(()=>refresh());
  await p.click('#list [data-chk]:not(:checked)'); // 国語 11:40 完了（+10分）
  console.log('acc:', (await p.textContent('#acc')).replace(/\s+/g,' ').trim());
  // 複製で実際の記録を写さない
  await p.click('.ti:has-text("国語")'); await p.click('#dupBtn'); console.log('dup as:', await p.evaluate(()=>JSON.stringify(items.filter(x=>x.title==='国語').map(x=>[x.as??null,x.doneAt??null]))));
  console.log('errors', errs); await b.close();
})();
