// テスト：カテゴリ「睡眠」「バイト」（古い8個の設定からの引き継ぎ・色の選択・集計）
// 実行方法：npm test（すべて）／ node tests/new_categories.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  await ctx.addInitScript(()=>{ if(!localStorage.getItem('schedule-settings')) localStorage.setItem('schedule-settings', JSON.stringify({cats:["国語","大事なこと","食事","運動","趣味","身の回り","遊び","その他"],goals:[5,0,0,0,0,0,0,0]})); });
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-19T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  console.log('cats:', await p.evaluate(()=>settings.cats.join(',')+' / '+settings.goals.join(',')));
  await p.click('#fab'); await p.fill('#title','アルバイト'); await p.fill('#start','08:00'); await p.fill('#end','09:00');
  console.log('colors:', await p.locator('#colors button').count());
  await p.click('#colors button:nth-child(10)'); console.log(await p.textContent('#catName'));
  await p.click('.save'); await p.locator('[data-chk]').click();
  console.log('stats:', await p.evaluate(()=>[...document.querySelectorAll('#catStats li')].map(x=>x.textContent.replace(/\s+/g,'')).filter(t=>/バイト|国語/.test(t)).join(' | ')));
  console.log('errors', errs); await b.close();
})();
