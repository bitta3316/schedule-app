// テスト：週のチャレンジ（表示・達成で +150 XP・同じ週は1回だけ）
// 実行方法：npm test（すべて）／ node tests/week_challenge.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL); await p.click('#tabs button:nth-child(3)');
  const c = await p.evaluate(()=>weekChallenge()); console.log('challenge:', c.label, c.v+'/'+c.goal);
  console.log('shown:', (await p.textContent('.wch')).replace(/\s+/g,' ').trim());
  // 目標に届くよう、仮に達成させる
  await p.evaluate(()=>{ window.weekChallenge = () => ({ label:'テスト', v: 5, goal: 5 }); });
  const xp0 = await p.evaluate(()=>game.xp); await p.evaluate(()=>refresh()); await p.waitForTimeout(800);
  await p.evaluate(()=>refresh()); await p.waitForTimeout(800);
  console.log('gained:', await p.evaluate(()=>game.xp) - xp0, '| count:', await p.evaluate(()=>game.wchCount), '| icon:', await p.textContent('.wch .mk'));
  console.log('errors', errs); await b.close();
})();
