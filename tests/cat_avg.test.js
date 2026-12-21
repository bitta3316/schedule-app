// テスト：今週のカテゴリ別時間に「1日平均（昨日まで）」を添える（今日は途中なので入れない・2日目から）
// 実行方法：npm test（すべて）／ node tests/cat_avg.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs=[];
  for (const t of ['2026-12-21T20:00:00','2026-12-23T20:00:00']) { // 月曜（1日目）と水曜（3日目）
    const p = await b.newPage(); p.on('pageerror',e=>errs.push(e.message));
    await p.clock.install({time:new Date(t)}); await p.goto(URL);
    await p.evaluate(()=>{ settings.ws=1; const sl=PALETTE[8];
      for (let i=0;i<=wkOff(today);i++){ const k=shift(weekStart(),i); days[k]=[{id:i+1,title:'睡眠',start:0,end:i===wkOff(today)?60:420,color:sl,note:'',done:true}]; }
      drawCats(); });
    console.log(t.slice(0,10), await p.$$eval('#catStats li',a=>a.map(x=>x.innerText.replace(/\s+/g,' ')).join(' | ')));
    await p.close();
  }
  console.log('errors', errs); await b.close();
})();
