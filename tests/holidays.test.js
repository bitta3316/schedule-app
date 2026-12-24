// テスト：日本の祝日の計算（2025〜2027年を公表されている一覧と照合）・見出しと「この週の予定」に祝日名
// 実行方法：npm test（すべて）／ node tests/holidays.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
// 内閣府「国民の祝日について」の一覧（振替休日・国民の休日を含む）
const OFFICIAL = {
  2025: '01-01 01-13 02-11 02-23 02-24 03-20 04-29 05-03 05-04 05-05 05-06 07-21 08-11 09-15 09-23 10-13 11-03 11-23 11-24',
  2026: '01-01 01-12 02-11 02-23 03-20 04-29 05-03 05-04 05-05 05-06 07-20 08-11 09-21 09-22 09-23 10-12 11-03 11-23',
  2027: '01-01 01-11 02-11 02-23 03-21 03-22 04-29 05-03 05-04 05-05 07-19 08-11 09-20 09-23 10-11 11-03 11-23',
};
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2027-01-01T09:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  for (const [y, want] of Object.entries(OFFICIAL)) {
    const got = await p.evaluate(y => Object.keys(holidays(Number(y))).sort().map(k => k.slice(5)).join(' '), y);
    console.log(y, got === want ? '一致' : `ちがう: ${got}`); if (got !== want) errs.push(y + ' がちがう');
  }
  console.log('head:', await p.textContent('#dayTag'));
  console.log('week:', await p.$$eval('#wkPlan .hol', a => a.map(x => x.textContent + ':' + x.title).join(' ')));
  console.log('not holiday:', JSON.stringify(await p.evaluate(()=>holiday('2027-01-04'))));
  console.log('errors', errs); await b.close();
})();
