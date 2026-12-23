// テスト：睡眠の予定から、寝る時刻・起きる時刻・長さの平均（5分単位）を出す・0時を過ぎて寝た日も数える・記録が少ないときは出さない
// 実行方法：npm test（すべて）／ node tests/sleep_rhythm.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-23T20:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const sl=()=>p.evaluate(()=>{ drawCats(); return $('sleepAvg').textContent; });
  console.log('none:', JSON.stringify(await sl()));
  await p.evaluate(()=>{ const c=PALETTE[8], o=PALETTE[0];
    // 日をまたぐ睡眠は、前の日の 23:xx〜24:00 と次の日の 0:00〜6:xx に分かれて入っている
    days[shift(today,-3)]=[{id:1,title:'睡眠',start:1380,end:1440,color:c,done:true},{id:9,title:'勉強',start:1200,end:1260,color:o}];
    days[shift(today,-2)]=[{id:2,title:'睡眠',start:0,end:390,color:c},{id:3,title:'睡眠',start:1410,end:1440,color:c},{id:8,title:'昼寝',start:780,end:810,color:c}];
    days[shift(today,-1)]=[{id:4,title:'睡眠',start:0,end:420,color:c}]; });
  console.log('avg:', await sl());
  // 0時を過ぎてから寝た日（0:30〜7:00）も入る：寝る (23:00, 23:30, 24:30) → 平均 23:40、起きる (6:30, 7:00, 7:00)
  await p.evaluate(()=>{ days[today]=[{id:5,title:'睡眠',start:30,end:420,color:PALETTE[8]}]; });
  console.log('after midnight:', await sl());
  console.log('errors', errs); await b.close();
})();
