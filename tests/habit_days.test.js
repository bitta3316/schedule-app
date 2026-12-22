// テスト：習慣のやる曜日（毎日→平日→土日）・休みの日は連続日数が切れない・今日の数・●○の点線
// 実行方法：npm test（すべて）／ node tests/habit_days.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-21T08:00:00')}); // 月曜
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  // 先週の水〜金にやった（土日はやっていない）
  await p.evaluate(()=>{ habits.push({id:7,title:'部活',log:['2026-12-16','2026-12-17','2026-12-18']},{id:8,title:'水を飲む',log:[]}); saveHabits(); setTab('habit'); refresh(); });
  const st=()=>p.evaluate(()=>`${$('habitCount').textContent} streak:${hStreak(habits[0])} btn:${document.querySelector('[data-hdw="7"]').textContent} dots:${[...document.querySelectorAll('.h7')[0].children].map(i=>i.className==='on'?'●':i.className==='off'?'-':'○').join('')}`);
  console.log('毎日:', await st());
  await p.click('[data-hdw="7"]'); console.log('平日:', await st());
  await p.click('[data-hdw="7"]'); console.log('土日:', await st(), await p.textContent('#habitList li:first-child .r'));
  await p.click('[data-hdw="7"]'); console.log('戻る:', await st());
  console.log('errors', errs); await b.close();
})();
