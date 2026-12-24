// テスト：チェック忘れの欄の「できなかった○件を明日へ」でまとめて移す（重ならない・入らない分は残す・取り消せる）
// 実行方法：npm test（すべて）／ node tests/move_all.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-22T21:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL); await p.evaluate(()=>{ TOAST_MS = 600000; }); await p.clock.runFor(1000); // 処理が遅くても「元に戻す」を押す前に消えないように
  await p.evaluate(()=>{ const c='#2f6fec';
    items=[{id:1,title:'英語',start:540,end:600,color:c,note:'☑辞書',done:false},{id:2,title:'数学',start:600,end:660,color:c,note:'',done:true},
           {id:3,title:'掃除',start:1140,end:1200,color:c,note:'',done:false},{id:4,title:'寝る準備',start:1320,end:1350,color:c,note:'',done:false}];
    days[shift(today,1)]=[{id:9,title:'学校',start:480,end:960,color:c,note:'',done:false}]; render(); });
  console.log('btn:', await p.textContent('[data-latemove]'));
  await p.click('[data-latemove]');
  const tm=()=>p.evaluate(()=>days[shift(today,1)].map(x=>`${x.title}${toHHMM(x.start)}${x.note?'('+x.note+')':''}`).join(' '));
  console.log('today:', await p.evaluate(()=>items.map(x=>x.title).join(' ')), '| tomorrow:', await tm(), '|', await p.textContent('#toastText'));
  await p.click('#toastBtn');
  console.log('undo today:', await p.evaluate(()=>items.map(x=>x.title).join(' ')), '| tomorrow:', await tm());
  console.log('errors', errs); await b.close();
})();
