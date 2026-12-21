// テスト：カウントダウン（追加・あと○日・今日です・過ぎたら消える・削除）
// 実行方法：npm test（すべて）／ node tests/countdown.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.click('#fab'); await p.fill('#title','数学'); await p.fill('#start','09:00'); await p.fill('#end','10:00'); await p.click('.save');
  await p.click('#menuBtn');
  for (const [n,d] of [['期末テスト','2027-01-01'],['大会','2026-12-20'],['旅行','2027-03-01']]) { await p.fill('#cdName',n); await p.fill('#cdDate',d); await p.click('#cdAdd'); }
  console.log('list:', (await p.textContent('#cdList')).replace(/\s+/g,' ').trim());
  await p.click('[data-cdel="2"]'); await p.keyboard.press('Escape');
  console.log('card:', (await p.$$eval('.cd', a=>a.map(x=>x.textContent).join(' | '))));
  await p.clock.setSystemTime(new Date('2026-12-21T08:00:00')); await p.clock.runFor(16000);
  console.log('next day:', (await p.$$eval('.cd', a=>a.map(x=>x.textContent).join(' | '))));
  // 勉強の目標：20時間、10日後。今日2時間やったら → あと18時間、1日1時間50分
  await p.evaluate(()=>{ settings.cd=[]; put(SET_KEY,settings); });
  await p.click('#menuBtn'); await p.fill('#cdName','模試'); await p.fill('#cdDate','2026-12-31'); await p.fill('#cdHours','20'); await p.click('#cdAdd'); await p.keyboard.press('Escape');
  console.log('goal:', await p.textContent('.cd'));
  await p.evaluate(()=>{ items.push({id:9,title:'数学',start:600,end:720,color:PALETTE[0],done:true}); render(); });
  console.log('after 2h:', await p.textContent('.cd'));
  console.log('errors', errs); await b.close();
})();
