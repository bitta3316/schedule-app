// テスト：この週の予定（7日分の横棒・件数・タップでその日へ）
// 実行方法：npm test（すべて）／ node tests/week_plan.test.js（これだけ）
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T12:10:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await p.evaluate(()=>{ const mk=(t,s,e,c,d)=>({id:newId(),title:t,start:s,end:e,color:PALETTE[c],done:d});
    days['2026-12-14']=[mk('睡眠',0,420,8,true),mk('学校',510,930,0,true),mk('バイト',1080,1260,9,true)];
    days['2026-12-16']=[mk('睡眠',0,400,8,true),mk('部活',960,1080,3,false)];
    days['2026-12-22']=[mk('テスト',540,600,0,false)]; save(); show(today); });
  await p.click('[data-wk="2026-12-16"]'); console.log('rows:', await p.locator('.wkrow[data-wk]').count(), '| cur:', await p.evaluate(()=>cur), '| counts:', (await p.$$eval('.wkrow[data-wk] .sub', a=>a.map(x=>x.textContent).join(',')))); console.log('errors', errs);
  await b.close();
})();
