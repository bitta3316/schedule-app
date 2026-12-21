// テスト：習慣ごとに、この7日間にやった日を ● で並べる（今日が右端・チェックするとすぐ変わる）
// 実行方法：npm test（すべて）／ node tests/habit_week.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-21T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ habits.push({id:5,title:'読書10分',log:[shift(today,-1),shift(today,-3),shift(today,-9)]}); saveHabits(); setTab('habit'); drawHabits(); });
  const dots=()=>p.$eval('.h7',e=>[...e.children].map(i=>i.className==='on'?'●':'○').join('')+' '+e.getAttribute('aria-label'));
  console.log('before:', await dots());
  await p.click('[data-h="5"]'); console.log('after:', await dots());
  await p.screenshot({path:'/tmp/claude-0/s/667414991230/scratchpad/habit.png'});
  console.log('errors', errs); await b.close();
})();
