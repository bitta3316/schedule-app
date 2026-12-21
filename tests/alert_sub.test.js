// テスト：開始のお知らせに、まだのチェック項目（持ち物など）を「準備：」として添える
// 実行方法：npm test（すべて）／ node tests/alert_sub.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time: new Date('2026-12-21T08:58:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ settings.alerts=true; settings.pre=0; settings.sound=false;
    items=[{id:1,title:'学校',start:540,end:600,color:'#2f6fec',note:'p.30 ☑筆箱 □教科書 □ノート',done:false},
           {id:2,title:'休み',start:600,end:610,color:'#2f6fec',note:'',done:false}]; render(); });
  await p.clock.runFor(3*60000); console.log('alert1:', JSON.stringify(await p.textContent('#toastText')));
  await p.clock.runFor(60*60000); console.log('alert2:', JSON.stringify(await p.textContent('#toastText')));
  console.log('errors', errs); await b.close();
})();
