// テスト：welcome_bulk_duplicate
// 実行方法：npm test（すべて）／ node tests/welcome_bulk_duplicate.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-18T07:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  console.log('welcome:', await p.isVisible('.welcome'), (await p.$$eval('.welcome [data-start]', a=>a.map(x=>x.textContent))).join(','));
   console.log('welcome on top:', await p.isVisible('#nowBox .welcome'));
  await p.click('[data-start="休日"]'); console.log('started:', await p.$$eval('#list .item', a=>a.length), 'tpl saved:', await p.evaluate(()=>Object.keys(templates).join(',')));
  // まとめて入力（明日に）
  await p.click('#next'); await p.click('[data-bulk], #bulkBtn');
  await p.fill('#bulkText', '９：００-10:00 数学\n10:10 英語 45分\n13:00 部活 90分\n19:00 夕食\nあいうえお\n9:30 重なる 10分');
  console.log('preview:', (await p.$$eval('#bulkPrev li', a=>a.map(x=>x.textContent.replace(/\s+/g,' ').trim()))).join(' | '));
  
  await p.click('#bulkAdd'); console.log('added:', await p.textContent('#toastText'), await p.$$eval('#list .tm', a=>a.map(x=>x.textContent).join(',')));
  // 複製
  await p.click('.ti:text-is("英語")'); await p.click('#dupBtn'); console.log('dup:', await p.textContent('#toastText'));
  await p.click('.ti:text-is("数学")'); await p.click('#dupBtn'); console.log('dup blocked:', await p.textContent('#msg')); await p.click('#cancel');
  console.log('errors', errs); await b.close();
})();
