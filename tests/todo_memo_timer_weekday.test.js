// テスト：todo_memo_timer_weekday
// 実行方法：npm test（すべて）／ node tests/todo_memo_timer_weekday.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  await ctx.addInitScript(()=>addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='main[data-tab] section:not([hidden]){display:block!important}';document.head.append(s)})); const p = await ctx.newPage();
  await p.clock.install({time: new Date('2026-12-18T10:20:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL); await p.evaluate(()=>{ TOAST_MS = 600000; }); await p.clock.runFor(1000); // 処理が遅くても「元に戻す」を押す前に消えないように
  const T=t=>`.ti:text-is("${t}")`;
  const titles=()=>p.$$eval('#list .item', a=>a.map(x=>x.querySelector('.tm').textContent+' '+x.querySelector('.ti').textContent).join(' | '));
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('数学','09:15','10:40'); await add('休憩','10:40','11:00'); await add('昼食','12:00','12:45');
  // やること → 時間を決める
  await p.fill('#todoIn','本を返す'); await p.click('#todoForm button');
  await p.click('[data-plan]'); console.log('plan slot:', await p.inputValue('#start'), await p.inputValue('#end'), await p.inputValue('#title'));
  await p.click('.save'); console.log('after plan:', await titles(), 'todos:', await p.$$eval('#todoList li', a=>a.length));
  // メモ
  await p.fill('#note','体操服を持っていく'); await p.reload(); await p.evaluate(()=>{ TOAST_MS = 600000; }); console.log('note:', await p.inputValue('#note'));
  // タイマー：今の予定(数学)の終わりまで → 20分
  await p.click('#tmOpen'); console.log('presets:', (await p.$$eval('#tmPre button', a=>a.map(x=>x.textContent))).join(','));
  await p.click('[data-tm="5"]'); await p.click('#tmGo'); await p.clock.runFor(60000); console.log('running:', await p.textContent('#tmLeft'), await p.textContent('#tmGo'));
  await p.click('#tmGo'); await p.clock.runFor(60000); console.log('paused:', await p.textContent('#tmLeft'));
  await p.click('#tmGo'); await p.clock.runFor(4*60000+1000); console.log('end:', await p.textContent('#tmLeft'), await p.textContent('#tmInfo'));
  await p.click('#tmClose');
  // 曜日テンプレート：今日(金=5)の予定を「平日」に保存して月〜金に割り当て
  await p.click('#menuBtn'); await p.fill('#tplName','平日'); await p.click('#tplSave');
  for (const w of [1,2,3,4,5]) await p.click(`[data-wd="${w}"]`);
  await p.click('#menuClose'); await p.click('#next'); // 土曜は空
  console.log('sat empty buttons:', await p.$$eval('.empty button', a=>a.map(x=>x.textContent).join(',')));
  // 月曜(12/21)に時間を進めてアプリを開き直す → 自動で入る
  await p.clock.setSystemTime(new Date('2026-12-21T08:00:00')); await p.reload(); await p.evaluate(()=>{ TOAST_MS = 600000; }); // 処理が遅くても「元に戻す」を押す前に消えないように
  console.log('monday auto:', await p.textContent('#toastText'), '|', await titles());
  await p.click('#toastBtn'); console.log('undo ->', (await titles()) || '(empty)');
  await p.reload(); await p.evaluate(()=>{ TOAST_MS = 600000; }); console.log('no re-apply:', (await titles()) || '(empty)', 'errors', errs);
  await p.click('#prev'); await p.click('#prev'); await p.click('#prev');
  
  await b.close();
})();
