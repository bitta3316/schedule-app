// テスト：バックアップ → 別の端末で読み込み（予定・実際の記録・ごほうび・コンボ・カウントダウン）
// 実行方法：npm test（すべて）／ node tests/backup_roundtrip.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs=[];
  const open = async () => { const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1}); const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T12:00:00')}); p.on('pageerror',e=>errs.push(e.message)); await p.goto(URL); return p; };
  const a = await open();
  await a.click('#fab'); await a.fill('#title','数学'); await a.fill('#start','09:00'); await a.fill('#end','10:00'); await a.click('.save');
  await a.evaluate(()=>{ items[0].as=535; items[0].doneAt=610; items[0].pe=600; save(); game.xp=500; game.maxCombo=4; game.rewards=[{lv:5,text:'ケーキ',got:false}]; saveGame(); settings.cd=[{name:'期末',date:'2027-01-10'}]; put(SET_KEY,settings); });
  await a.click('#menuBtn'); await a.click('#bkCopy'); await a.waitForTimeout(300);
  const txt = await a.evaluate(()=>JSON.stringify({ days, templates, notes, todos, tplDays, game, habits, archive, moods, settings }));
  const c = await open();
  await c.click('#menuBtn'); await c.fill('#bkText', txt); await c.click('#bkLoad');
  console.log('restored:', await c.evaluate(()=>JSON.stringify([days['2026-12-20'].map(x=>[x.title,x.as,x.doneAt,x.pe]), game.xp, game.maxCombo, game.rewards, settings.cd])));
  console.log('errors', errs); await b.close();
})();
