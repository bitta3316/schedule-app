// テスト：達成カレンダーのマスをタップ → 記録・上位カテゴリ、予定が残っている日は「この日の予定を見る」でその日を開く
// 実行方法：npm test（すべて）／ node tests/cal_info.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-24T09:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ const m=Array(10).fill(0); m[0]=120; m[8]=420; m[3]=30;
    archive['2026-12-01']=[4,5,40,m]; days[shift(today,-1)]=[{id:1,title:'英語',start:540,end:600,color:PALETTE[0],note:'',done:true}];
    archive[shift(today,-1)]=[1,1,12,Array(10).fill(0)]; setTab('grow'); drawCal(); });
  await p.click('[data-cal="2026-12-01"]'); console.log('old:', await p.innerText('#calInfo'), '| btn:', await p.$$eval('[data-calopen]',a=>a.length));
  await p.click('[data-cal="2026-12-23"]'); console.log('recent:', await p.innerText('#calInfo'));
  await p.click('[data-calopen]'); console.log('opened:', await p.evaluate(()=>cur), await p.evaluate(()=>!document.querySelector('[data-tab="plan"]').hidden), await p.textContent('#list'));
  // 祝日のマス：説明に祝日名
  await p.evaluate(()=>{ archive['2026-11-23']=[2,2,20,Array(10).fill(0)]; drawCal.last=null; setTab('grow'); drawCal(); });
  await p.click('[data-cal="2026-11-23"]'); console.log('holiday:', await p.innerText('#calInfo'), '|', await p.getAttribute('[data-cal="2026-11-23"]','aria-label'));
  console.log('errors', errs); await b.close();
})();
