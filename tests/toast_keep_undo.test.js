// テスト：「元に戻す」つきのお知らせの間に来たお知らせ（ボーナスなど）は下の行に書き足し、「元に戻す」は消さない
// 実行方法：npm test（すべて）／ node tests/toast_keep_undo.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-24T09:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL); await p.clock.runFor(1000);
  await p.evaluate(()=>{ items=[{id:1,title:'数学',start:600,end:660,color:'#2f6fec',note:'',done:false}]; render();
    snap(); items=[]; render(); toast('「数学」を消しました'); toast('バッジ獲得：A', false); toast('ボーナス +5', false); toast('もう1つ', false); });
  const t=()=>p.evaluate(()=>JSON.stringify($('toastText').textContent)+' btn:'+!$('toastBtn').hidden);
  console.log('stack:', await t());
  await p.click('#toastBtn'); console.log('undo:', await p.evaluate(()=>items.map(x=>x.title).join()));
  await p.evaluate(()=>toast('ふつうのお知らせ', false)); console.log('plain:', await t());
  await p.evaluate(()=>toast('次の操作')); console.log('new undo replaces:', await t());
  console.log('errors', errs); await b.close();
})();
