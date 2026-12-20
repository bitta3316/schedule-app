// テスト：くり返し予定（毎週同じ曜日に入る・消しても戻らない・やめる・メニュー一覧）
// 実行方法：npm test（すべて）／ node tests/repeat.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-22T08:00:00')}); // 火曜
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.click('#fab'); await p.fill('#title','バイト'); await p.fill('#start','17:00'); await p.fill('#end','21:00'); await p.click('.save');
  await p.click('.ti:has-text("バイト")'); console.log('btn:', (await p.textContent('#repBox')).replace(/\s+/g,' ').trim()); await p.click('[data-rep="2"]');
  console.log('toast:', await p.textContent('#toastText'));
  console.log('next tue:', await p.evaluate(()=>JSON.stringify(days['2026-12-29'])));
  await p.click('#next'); for (let i=0;i<6;i++) await p.click('#next');
  console.log('cur', await p.evaluate(()=>cur), 'items:', await p.evaluate(()=>items.map(x=>x.title).join()));
  await p.click('.ti:has-text("バイト")'); await p.click('#del').catch(()=>{}); await p.click('#del').catch(()=>{});
  await p.click('#prev'); await p.click('#next'); console.log('after delete+revisit:', await p.evaluate(()=>items.map(x=>x.title).join()) || '(なし)');
  await p.click('#menuBtn'); console.log('menu:', (await p.textContent('#repList')).replace(/\s+/g,' ').trim());
  await p.click('[data-rdel="0"]'); console.log('reps:', await p.evaluate(()=>settings.reps.length));
  // 平日でくり返す → 月〜金の5件・やめると全部消える
  await p.keyboard.press('Escape'); await p.click('#toToday');
  await p.click('.ti:has-text("バイト")'); await p.click('[data-rep="1,2,3,4,5"]');
  console.log('weekday reps:', await p.evaluate(()=>settings.reps.map(r=>r.dow).join()), '| next mon:', await p.evaluate(()=>(days['2026-12-28']||[]).map(x=>x.title).join()));
  await p.click('.ti:has-text("バイト")'); console.log('stop btn:', await p.textContent('#repBox')); await p.click('[data-rep="stop"]');
  console.log('after stop:', await p.evaluate(()=>settings.reps.length));
  console.log('errors', errs); await b.close();
})();
