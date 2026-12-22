// テスト：先週のまとめに習慣ごとの「やった日/やる日」を出す（やらない曜日・作る前の日は数えない）
// 実行方法：npm test（すべて）／ node tests/report_habits.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-22T08:00:00')}); // 火曜。先週＝12/14(月)〜12/20(日)
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ settings.ws=1;
    archive['2026-12-15']=[3,4,30,Array(10).fill(0)];
    habits.push({id:new Date(2026,11,1).getTime(),title:'部活',dw:[1,2,3,4,5],log:['2026-12-14','2026-12-15','2026-12-16','2026-12-19']}, // 平日5日中3日＋土曜1日
                {id:new Date(2026,11,18,9).getTime(),title:'読書',log:['2026-12-18','2026-12-20']}); // 12/18に作った → 3日中2日
    openReport(); });
  console.log(await p.$$eval('#repBody .cats li',a=>a.map(x=>x.innerText.replace(/\s+/g,' ')).join(' | ')));
  console.log('errors', errs); await b.close();
})();
