// テスト：前に実際にかかった時間（新しい5回の平均・5分単位）を入力シートに出す・ボタンでその長さにする
// 実行方法：npm test（すべて）／ node tests/act_hint.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-21T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ const c='#2f6fec';
    days[shift(today,-2)]=[{id:1,title:'宿題',start:1200,end:1260,color:c,note:'',done:true,as:1205,doneAt:1285}]; // 80分
    days[shift(today,-1)]=[{id:2,title:'宿題',start:1200,end:1260,color:c,note:'',done:true,doneAt:1270},           // 70分
                           {id:3,title:'散歩',start:1000,end:1030,color:c,note:'',done:false}]; });
  const hint=()=>p.textContent('#actHint');
  await p.click('#fab'); console.log('empty:', JSON.stringify(await hint()));
  await p.fill('#title','宿題'); await p.dispatchEvent('#title','input');
  console.log('hint:', await hint(), '| end:', await p.inputValue('#end'));
  await p.click('#actHint [data-avg]'); console.log('applied end:', await p.inputValue('#end'), '| btn:', await p.$$eval('#actHint [data-avg]',a=>a.length));
  await p.fill('#title','散歩'); await p.dispatchEvent('#title','input'); console.log('no record:', JSON.stringify(await hint()));
  console.log('errors', errs); await b.close();
})();
