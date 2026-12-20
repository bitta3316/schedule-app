// テスト：月のまとめ（今月・前の月・前の月との差）
// 実行方法：npm test（すべて）／ node tests/month_report.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  await ctx.addInitScript(()=>{ if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded','1'); localStorage.setItem('schedule-report', JSON.stringify('2026-12-14'));
    const a={}, c=[60,0,0,30,0,0,0,0,420,0];
    for (let d=1; d<=19; d++) a['2026-12-'+String(d).padStart(2,'0')]=[3,4,30,c];
    for (let d=1; d<=10; d++) a['2026-11-'+String(d).padStart(2,'0')]=[2,4,20,c];
    localStorage.setItem('schedule-archive', JSON.stringify(a)); });
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL); await p.click('#tabs button:nth-child(3)'); await p.click('#monthBtn');
  const body=async()=>(await p.textContent('#repTitle'))+' | '+(await p.textContent('#repBody')).replace(/\s+/g,' ').trim().slice(0,120);
  console.log('this:', await body());
  await p.click('[data-mo="1"]'); console.log('prev:', await body());
  console.log('errors', errs); await b.close();
})();
