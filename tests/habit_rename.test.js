// テスト：習慣の名前をタップで直す（Enter・ほかを押す で保存、Escape でやめる、空なら変えない）・記録は消えない
// 実行方法：npm test（すべて）／ node tests/habit_rename.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-22T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ habits.push({id:7,title:'読書',log:['2026-12-21']},{id:8,title:'水',log:[]}); saveHabits(); setTab('habit'); refresh(); });
  const names=()=>p.evaluate(()=>habits.map(h=>h.title+':'+h.log.length).join(' '));
  await p.click('[data-hren="7"]'); await p.fill('#hEditIn','読書20分'); await p.press('#hEditIn','Enter'); console.log('enter:', await names());
  await p.click('[data-hren="8"]'); await p.fill('#hEditIn','水を飲む'); await p.click('#habitCount'); console.log('blur:', await names());
  await p.click('[data-hren="8"]'); await p.fill('#hEditIn','やめる'); await p.press('#hEditIn','Escape'); console.log('esc:', await names());
  await p.click('[data-hren="8"]'); await p.fill('#hEditIn',''); await p.press('#hEditIn','Enter'); console.log('empty:', await names());
  await p.click('[data-hren="7"]'); await p.clock.runFor(16000); console.log('still editing:', await p.$$eval('#hEditIn',a=>a.length));
  await p.press('#hEditIn','Escape');
  await p.click('[data-h="8"]'); console.log('check still works:', await names());
  console.log('errors', errs); await b.close();
})();
