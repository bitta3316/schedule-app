// テスト：アプリが見えていないときは15秒ごとの描き直しをしない・戻ったらすぐ描き直す（お知らせの確認は続ける）
// 実行方法：npm test（すべて）／ node tests/hidden_refresh.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.clock.install({time: new Date('2026-12-21T10:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ window.n={r:0,a:0}; const r=refresh, a=checkAlerts; window.refresh=()=>{n.r++;r();}; window.checkAlerts=()=>{n.a++;a();};
    window.__h=false; Object.defineProperty(document,'hidden',{get:()=>__h}); });
  await p.clock.runFor(31000); console.log('visible:', await p.evaluate(()=>JSON.stringify(n)));
  await p.evaluate(()=>{ __h=true; n.r=0; n.a=0; }); await p.clock.runFor(31000); console.log('hidden:', await p.evaluate(()=>JSON.stringify(n)));
  await p.evaluate(()=>{ __h=false; document.dispatchEvent(new Event('visibilitychange')); }); console.log('back:', await p.evaluate(()=>n.r));
  console.log('errors', errs); await b.close();
})();
