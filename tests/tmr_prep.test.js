// テスト：今日の予定が終わったら「今の予定」に明日の準備（明日の□項目）を出し、押すと明日の予定に保存される
// 実行方法：npm test（すべて）／ node tests/tmr_prep.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-24T21:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ const c=PALETTE[0]; items=[{id:9,title:'夕食',start:1080,end:1140,color:c,note:'',done:true}];
    days[shift(today,1)]=[{id:1,title:'学校',start:510,end:930,color:c,note:'□教科書 □水筒'}]; render(); });
  const box=()=>p.innerText('#nowBox');
  console.log('before:', (await box()).replace(/\n+/g,' / '));
  await p.click('#nowBox [data-sk] >> nth=0');
  console.log('after:', (await box()).replace(/\n+/g,' / '));
  console.log('saved:', await p.evaluate(()=>JSON.parse(localStorage.getItem(KEY))[shift(today,1)][0].note), '| today:', await p.evaluate(()=>items.map(x=>x.title).join()));
  await p.click('#nowBox [data-sk] >> nth=1'); console.log('all:', (await box()).includes('すべて済み'));
  console.log('errors', errs); await b.close();
})();
